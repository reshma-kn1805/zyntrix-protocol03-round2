import React, { useMemo, useState } from 'react';
import Papa from 'papaparse';
import {
  Building2,
  Upload,
  Download,
  Printer,
  AlertTriangle,
  Info,
  FlaskConical,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ChemistInvoiceRow } from '../types';
import { APP_CONFIG } from '../config/app';
import { COPY } from '../config/copy';
import { matchBatchAgainstDataset, normaliseBatch } from '../lib/matchingEngine';
import { SafetyNote } from '../components/SafetyNote';

interface ParsedCsvState {
  fileName: string;
  headers: string[];
  rawRows: Record<string, string>[];
}

function guessColumn(headers: string[], candidates: string[]): string {
  for (const cand of candidates) {
    const found = headers.find((h) => h.toLowerCase().replace(/[^a-z]/g, '') === cand);
    if (found) return found;
  }
  for (const cand of candidates) {
    const found = headers.find((h) => h.toLowerCase().includes(cand));
    if (found) return found;
  }
  return '';
}

export const ChemistPage: React.FC = () => {
  const { dataset, loadDec2026Update, pushToast } = useApp();

  const [csvState, setCsvState] = useState<ParsedCsvState | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const [batchCol, setBatchCol] = useState('');
  const [productCol, setProductCol] = useState('');
  const [mfrCol, setMfrCol] = useState('');
  const [qtyCol, setQtyCol] = useState('');

  const loadCsvText = (text: string, fileName: string) => {
    setCsvError(null);
    const trimmed = text.trim();
    if (!trimmed) {
      setCsvError('The uploaded CSV file is empty.');
      return;
    }

    const parsed = Papa.parse<Record<string, string>>(trimmed, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });

    const headers = (parsed.meta.fields ?? []).filter((h) => h.length > 0);
    if (headers.length === 0 || parsed.data.length === 0) {
      setCsvError('Malformed CSV: could not find header columns and data rows. Expected columns like batch, product, qty.');
      return;
    }

    const guessedBatch = guessColumn(headers, ['batch', 'batchno', 'batchnumber', 'lot']);
    const guessedProduct = guessColumn(headers, ['product', 'medicine', 'item', 'drug', 'name']);
    const guessedMfr = guessColumn(headers, ['manufacturer', 'company', 'mfr', 'maker']);
    const guessedQty = guessColumn(headers, ['qty', 'quantity', 'units', 'count', 'stock']);

    if (!guessedBatch && headers.length < 1) {
      setCsvError('Could not detect a batch column in this CSV.');
      return;
    }

    setCsvState({ fileName, headers, rawRows: parsed.data });
    setBatchCol(guessedBatch || headers[0] || '');
    setProductCol(guessedProduct);
    setMfrCol(guessedMfr);
    setQtyCol(guessedQty);

    pushToast({
      kind: 'success',
      title: `Loaded ${fileName}`,
      detail: `${parsed.data.length} line(s) screened against ${dataset.label}.`,
    });
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && file.type && !file.type.includes('csv') && !file.type.includes('text')) {
      setCsvError('Unsupported file format. Please upload a CSV invoice file.');
      return;
    }
    try {
      const text = await file.text();
      loadCsvText(text, file.name);
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : 'Failed to read CSV file.');
    }
  };

  const handleLoadSampleInvoice = async () => {
    try {
      const res = await fetch(APP_CONFIG.sampleCsvPath);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      loadCsvText(text, 'sample-invoice.csv');
    } catch {
      // Fallback exact inline text so sample works even without fetch
      const inline = [
        'batch,product,manufacturer,qty',
        'PCM24117,Paracetamol Tablets IP 500 mg,Apexa Healthcare Pvt. Ltd.,120',
        'MET24088,Metformin Hydrochloride Tablets IP 500 mg,Novacure Formulations Pvt. Ltd.,85',
        'VIT25001,Multivitamin & Minerals Tablets,Solstice Remedies LLP,200',
      ].join('\n');
      loadCsvText(inline, 'sample-invoice.csv');
    }
  };

  const screenedRows: ChemistInvoiceRow[] = useMemo(() => {
    if (!csvState || !batchCol) return [];
    const rows = csvState.rawRows.map((raw, idx) => {
      const batchNo = normaliseBatch(String(raw[batchCol] ?? ''));
      const product = productCol ? String(raw[productCol] ?? '').trim() : '';
      const manufacturer = mfrCol ? String(raw[mfrCol] ?? '').trim() : '';
      const qtyRaw = qtyCol ? Number(String(raw[qtyCol] ?? '0').replace(/[^0-9.-]/g, '')) : 0;
      const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? qtyRaw : 0;
      const matchResult = matchBatchAgainstDataset({ batchNo, product, manufacturer }, dataset);
      return {
        rowNumber: idx + 1,
        batchNo,
        product,
        manufacturer,
        qty,
        raw,
        matchResult,
      };
    });

    // Flagged-first sorting: ALERT_FOUND (0) -> POSSIBLE_MATCH (1) -> NO_MATCH (2)
    const rank = (s: ChemistInvoiceRow['matchResult']['status']) =>
      s === 'ALERT_FOUND' ? 0 : s === 'POSSIBLE_MATCH' ? 1 : 2;
    return rows.sort((a, b) => rank(a.matchResult.status) - rank(b.matchResult.status));
  }, [csvState, batchCol, productCol, mfrCol, qtyCol, dataset]);

  const kpis = useMemo(() => {
    const flagged = screenedRows.filter((r) => r.matchResult.status === 'ALERT_FOUND');
    const possible = screenedRows.filter((r) => r.matchResult.status === 'POSSIBLE_MATCH');
    const qtyAtRisk = flagged.reduce((sum, r) => sum + r.qty, 0);
    return {
      flaggedCount: flagged.length,
      possibleCount: possible.length,
      linesChecked: screenedRows.length,
      qtyAtRisk,
    };
  }, [screenedRows]);

  const handleExportFlaggedCsv = () => {
    const flagged = screenedRows.filter((r) => r.matchResult.status !== 'NO_MATCH');
    if (flagged.length === 0) {
      pushToast({ kind: 'info', title: 'No flagged rows to export' });
      return;
    }
    const csv = Papa.unparse(
      flagged.map((r) => ({
        batch: r.batchNo,
        product: r.product,
        manufacturer: r.manufacturer,
        qty: r.qty,
        status: r.matchResult.status,
        finding: r.matchResult.headline,
        dataset: dataset.label,
        disclaimer: `${COPY.demoBadge} — ${COPY.notOfficialNote}`,
      }))
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `batchguard-flagged-${dataset.version}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="stack-lg animate-fade-up">
      <div className="page-header">
        <div>
          <div className="row-wrap" style={{ marginBottom: 4 }}>
            <span className="badge badge-lavender">
              <Building2 size={14} /> Chemist Mode
            </span>
            <span className="badge badge-demo-light">
              <FlaskConical size={14} /> {COPY.demoBadge}
            </span>
          </div>
          <h1 className="page-title">Stock Invoice Screening</h1>
          <p className="page-subtitle">
            Import a pharmacy CSV invoice to screen all batches against <strong>{dataset.label}</strong> ({COPY.notOfficialNote}).
          </p>
        </div>

        <div className="row-wrap no-print">
          {dataset.version !== 'v2-dec2026' && (
            <button type="button" className="btn btn-orange btn-sm" onClick={() => void loadDec2026Update()}>
              <RefreshCw size={15} />
              Load Dec 2026 update
            </button>
          )}
          <a href={APP_CONFIG.sampleCsvPath} download="sample-invoice.csv" className="btn btn-secondary btn-sm">
            <Download size={15} />
            Template CSV
          </a>
        </div>
      </div>

      {/* Drop Zone */}
      <section
        className="card stack-md no-print"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          void handleFileSelected(e.dataTransfer.files?.[0]);
        }}
        style={{
          borderStyle: 'dashed',
          borderWidth: 2,
          borderColor: isDragOver ? 'var(--primary)' : 'var(--border-strong)',
          background: isDragOver ? 'var(--primary-soft)' : 'var(--surface)',
        }}
      >
        <div className="row-between">
          <div className="row-wrap" style={{ gap: '0.85rem' }}>
            <span
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: 'var(--lavender-soft)',
                color: 'var(--lavender-dark)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <FileSpreadsheet size={24} />
            </span>
            <div>
              <h2 style={{ fontSize: 'var(--text-h3)' }}>
                {csvState ? `Loaded: ${csvState.fileName}` : 'Drop a CSV invoice here'}
              </h2>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
                Columns: batch, product, manufacturer (optional), qty. Screened 100% locally.
              </p>
            </div>
          </div>

          <div className="row-wrap">
            <button type="button" className="btn btn-primary" onClick={() => void handleLoadSampleInvoice()}>
              <FileSpreadsheet size={17} />
              Load sample invoice (3 batches)
            </button>
            <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
              <Upload size={17} />
              Upload CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => {
                  void handleFileSelected(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {csvError && (
          <div className="status-banner status-banner-alert" role="alert" style={{ padding: '0.8rem 1rem' }}>
            <span className="row-wrap" style={{ fontSize: 'var(--text-sm)' }}>
              <AlertTriangle size={16} />
              {csvError}
            </span>
          </div>
        )}
      </section>

      {/* Column Mapping */}
      {csvState && (
        <section className="card stack-sm no-print">
          <div style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--text-secondary)' }}>
            Column mapping ({csvState.rawRows.length} rows detected)
          </div>
          <div className="grid-auto-sm">
            <label className="field">
              <span className="field-label">Batch column *</span>
              <select className="select" value={batchCol} onChange={(e) => setBatchCol(e.target.value)}>
                {csvState.headers.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Product column</span>
              <select className="select" value={productCol} onChange={(e) => setProductCol(e.target.value)}>
                <option value="">(None)</option>
                {csvState.headers.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Manufacturer column</span>
              <select className="select" value={mfrCol} onChange={(e) => setMfrCol(e.target.value)}>
                <option value="">(None)</option>
                {csvState.headers.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Quantity column</span>
              <select className="select" value={qtyCol} onChange={(e) => setQtyCol(e.target.value)}>
                <option value="">(None)</option>
                {csvState.headers.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </label>
          </div>

          <details style={{ marginTop: '0.35rem' }}>
            <summary style={{ cursor: 'pointer', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--primary)' }}>
              Preview raw CSV rows (first {Math.min(5, csvState.rawRows.length)} of {csvState.rawRows.length})
            </summary>
            <div style={{ overflowX: 'auto', marginTop: '0.5rem' }}>
              <table className="chemist-preview-table">
                <thead>
                  <tr>
                    {csvState.headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {csvState.rawRows.slice(0, 5).map((row, idx) => (
                    <tr key={idx}>
                      {csvState.headers.map((h) => (
                        <td key={h}>{String(row[h] ?? '')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}

      {/* Results & KPIs */}
      {screenedRows.length > 0 && (
        <>
          <div className="grid-auto-sm">
            <div
              className="card"
              style={
                kpis.flaggedCount > 0
                  ? { background: 'var(--alert-red-soft)', borderColor: 'var(--alert-red-border)' }
                  : undefined
              }
            >
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: kpis.flaggedCount > 0 ? 'var(--alert-red-dark)' : 'var(--muted)' }}>
                Screening summary
              </div>
              <div
                style={{
                  fontSize: '1.45rem',
                  fontWeight: 800,
                  fontFamily: 'var(--font-display)',
                  color: kpis.flaggedCount > 0 ? 'var(--alert-red-dark)' : 'var(--text)',
                  marginTop: 4,
                }}
              >
                {kpis.flaggedCount} flagged {kpis.flaggedCount === 1 ? 'batch' : 'batches'} found
              </div>
              <div style={{ fontSize: '0.84rem', color: kpis.flaggedCount > 0 ? 'var(--alert-red-dark)' : 'var(--muted)', marginTop: 2 }}>
                {kpis.possibleCount} possible match(es)
              </div>
            </div>

            <div className="card">
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--muted)' }}>
                Lines checked
              </div>
              <div style={{ fontSize: '1.9rem', fontWeight: 800, fontFamily: 'var(--font-display)', marginTop: 4 }}>
                {kpis.linesChecked}
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>Against {dataset.snapshotDate}</div>
            </div>

            <div className="card">
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--muted)' }}>
                Quantity at risk
              </div>
              <div style={{ fontSize: '1.9rem', fontWeight: 800, fontFamily: 'var(--font-display)', marginTop: 4 }}>
                {kpis.qtyAtRisk}
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>Units in flagged batches</div>
            </div>
          </div>

          <section className="card stack-md">
            <div className="row-between">
              <div>
                <h2 style={{ fontSize: 'var(--text-h2)' }}>Stock Review Report (Flagged First)</h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                  {COPY.demoBadge} · {COPY.notOfficialNote} · Snapshot: {dataset.label}
                </p>
              </div>
              <div className="row-wrap no-print">
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportFlaggedCsv}>
                  <Download size={15} />
                  Export flagged CSV
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
                  <Printer size={15} />
                  Print report
                </button>
              </div>
            </div>

            {/* Responsive stacked cards on mobile, table on tablet/desktop */}
            <div className="chemist-table-wrap">
              <table className="chemist-table">
                <thead>
                  <tr>
                    <th>Batch</th>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Severity / Status</th>
                    <th>Finding</th>
                  </tr>
                </thead>
                <tbody>
                  {screenedRows.map((r) => {
                    const isAlert = r.matchResult.status === 'ALERT_FOUND';
                    const isPossible = r.matchResult.status === 'POSSIBLE_MATCH';
                    const severityColor = isAlert
                      ? 'var(--alert-red)'
                      : isPossible
                        ? 'var(--caution-amber)'
                        : 'var(--info-blue)';
                    return (
                      <tr
                        key={`${r.rowNumber}-${r.batchNo}`}
                        style={{
                          background: isAlert
                            ? '#FFF5F5'
                            : isPossible
                              ? '#FFFBF4'
                              : '#FFFFFF',
                        }}
                      >
                        <td data-label="Batch">
                          <div className="row-wrap" style={{ gap: '0.45rem' }}>
                            <span
                              aria-hidden="true"
                              style={{
                                width: 5,
                                height: 26,
                                borderRadius: 4,
                                background: severityColor,
                                display: 'inline-block',
                              }}
                            />
                            <span className="font-mono" style={{ fontWeight: 800 }}>
                              {r.batchNo}
                            </span>
                          </div>
                        </td>
                        <td data-label="Product">
                          <div style={{ fontWeight: 600 }}>{r.product || '—'}</div>
                          {r.manufacturer && (
                            <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{r.manufacturer}</div>
                          )}
                        </td>
                        <td data-label="Qty" className="font-mono" style={{ fontWeight: 600 }}>
                          {r.qty || '—'}
                        </td>
                        <td data-label="Status">
                          {isAlert ? (
                            <span className="badge badge-alert">
                              <AlertTriangle size={13} /> {r.matchResult.alert?.type ?? 'NSQ'} Flagged
                            </span>
                          ) : isPossible ? (
                            <span className="badge badge-caution">
                              <AlertTriangle size={13} /> Possible match
                            </span>
                          ) : (
                            <span className="badge badge-info">
                              <Info size={13} /> No match
                            </span>
                          )}
                        </td>
                        <td data-label="Finding" style={{ fontSize: 'var(--text-sm)' }}>
                          <div>{r.matchResult.headline}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                            {COPY.demoBadge} · {COPY.notOfficialNote}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {kpis.flaggedCount > 0 && (
            <section className="card stack-sm">
              <h3 style={{ fontSize: 'var(--text-h3)' }}>Next steps for flagged stock</h3>
              <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {COPY.whatToDoNextChemist.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <SafetyNote />

      <style>{`
        .chemist-table-wrap {
          width: 100%;
          overflow-x: auto;
        }
        .chemist-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }
        .chemist-table th {
          padding: 0.7rem 0.8rem;
          font-size: 0.875rem;
          font-weight: 700;
          color: var(--text-secondary);
          border-bottom: 2px solid var(--border-strong);
          background: var(--surface-subtle);
        }
        .chemist-table td {
          padding: 0.85rem 0.8rem;
          border-bottom: 1px solid var(--border);
          vertical-align: middle;
        }
        .chemist-preview-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.85rem;
          text-align: left;
          border: 1px solid var(--border);
          border-radius: 8px;
          overflow: hidden;
        }
        .chemist-preview-table th,
        .chemist-preview-table td {
          padding: 0.45rem 0.65rem;
          border-bottom: 1px solid var(--border);
          border-right: 1px solid var(--border);
          white-space: nowrap;
        }
        .chemist-preview-table th {
          background: var(--surface-subtle);
          font-weight: 700;
          color: var(--text-secondary);
        }
        @media (max-width: 767px) {
          .chemist-table thead {
            display: none;
          }
          .chemist-table, .chemist-table tbody, .chemist-table tr, .chemist-table td {
            display: block;
            width: 100%;
          }
          .chemist-table tr {
            border: 1px solid var(--border);
            border-radius: 12px;
            margin-bottom: 0.75rem;
            padding: 0.45rem 0.75rem;
          }
          .chemist-table td {
            border-bottom: 1px dashed var(--border);
            padding: 0.45rem 0;
            display: flex;
            flex-direction: column;
            gap: 0.2rem;
          }
          .chemist-table td:last-child {
            border-bottom: none;
          }
          .chemist-table td::before {
            content: attr(data-label);
            font-size: 0.78rem;
            font-weight: 700;
            color: var(--muted);
            text-transform: uppercase;
            letter-spacing: 0.04em;
          }
        }
      `}</style>
    </div>
  );
};

