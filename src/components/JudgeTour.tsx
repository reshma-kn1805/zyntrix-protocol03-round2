import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, X, ScanLine, Package, Building2, CheckCircle2, RotateCcw } from 'lucide-react';
import { useApp, NOV_2026_DATASET } from '../context/AppContext';
import { DEMO_STRIPS } from '../config/app';
import { matchBatchAgainstDataset } from '../lib/matchingEngine';

export const JudgeTour: React.FC = () => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const {
    dataset,
    setPendingScanBatch,
    addToCabinet,
    loadDec2026Update,
    resetToNov2026Baseline,
    pushToast,
  } = useApp();

  const runScenario1 = () => {
    const strip = DEMO_STRIPS[0];
    setPendingScanBatch({
      fields: {
        batchNo: strip.batchNo,
        product: strip.product,
        manufacturer: strip.manufacturer,
        mfgDate: strip.mfgDate,
        expDate: strip.expDate,
      },
      sourceMethod: 'demo-strip',
      thumbnailDataUrl: strip.imagePath,
      autoRunMatch: true,
    });
    setOpen(false);
    navigate('/scan');
  };

  const runScenario2 = () => {
    const strip = DEMO_STRIPS[1];
    setPendingScanBatch({
      fields: {
        batchNo: strip.batchNo,
        product: strip.product,
        manufacturer: strip.manufacturer,
        mfgDate: strip.mfgDate,
        expDate: strip.expDate,
      },
      sourceMethod: 'demo-strip',
      thumbnailDataUrl: strip.imagePath,
      autoRunMatch: true,
    });
    setOpen(false);
    navigate('/scan');
  };

  const runScenario3 = async () => {
    // Ensure we start from Nov 2026 baseline so user sees MET24088 go from NO_MATCH -> ALERT_FOUND
    await resetToNov2026Baseline();
    const strip = DEMO_STRIPS[2];
    const fields = {
      batchNo: strip.batchNo,
      product: strip.product,
      manufacturer: strip.manufacturer,
      mfgDate: strip.mfgDate,
      expDate: strip.expDate,
    };
    const preMatch = matchBatchAgainstDataset(fields, NOV_2026_DATASET);
    await addToCabinet({
      fields,
      matchResult: preMatch,
      thumbnailDataUrl: strip.imagePath,
      sourceMethod: 'demo-strip',
    });
    await loadDec2026Update();
    setOpen(false);
    navigate('/cabinet');
  };

  const runScenario4 = async () => {
    if (dataset.version !== 'v2-dec2026') {
      await loadDec2026Update();
    }
    pushToast({
      kind: 'info',
      title: 'Scenario 4 ready',
      detail: 'Click "Load sample invoice (3 batches)" in Chemist Mode to run the real CSV check.',
    });
    setOpen(false);
    navigate('/chemist');
  };

  return (
    <>
      <button
        type="button"
        className="judge-tour-fab no-print"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Open Judge Demo Tour"
        style={{
          position: 'fixed',
          right: '1rem',
          bottom: 'calc(var(--bottom-nav-height) + 1rem + env(safe-area-inset-bottom))',
          zIndex: 55,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.45rem',
          minHeight: 46,
          padding: '0.6rem 1rem',
          borderRadius: 'var(--radius-full)',
          background: 'linear-gradient(135deg, var(--navy-900), var(--navy-700))',
          color: '#FFFFFF',
          border: '1.5px solid rgba(34, 211, 238, 0.55)',
          boxShadow: 'var(--shadow-lg)',
          fontWeight: 700,
          fontSize: '0.9rem',
          cursor: 'pointer',
        }}
      >
        <Compass size={18} style={{ color: '#22D3EE' }} aria-hidden="true" />
        <span>Judge Tour</span>
      </button>

      {open && (
        <div
          className="drawer-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Judge Demo Tour"
          onClick={() => setOpen(false)}
        >
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()} style={{ width: 'min(420px, 100vw)' }}>
            <div className="drawer-header">
              <div className="row-wrap">
                <Compass size={20} style={{ color: 'var(--primary)' }} />
                <h2 style={{ fontSize: 'var(--text-h3)' }}>Judge Tour (4 Scenarios)</h2>
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setOpen(false)} aria-label="Close Judge Tour">
                <X size={20} />
              </button>
            </div>
            <div className="drawer-body stack-md">
              <p style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)' }}>
                Each step uses the real matching engine and dataset state — no hardcoded results.
              </p>

              <button type="button" className="card card-hover stack-sm" onClick={runScenario1} style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}>
                <div className="row-between">
                  <span className="row-wrap" style={{ fontWeight: 700 }}>
                    <ScanLine size={18} style={{ color: 'var(--alert-red)' }} />
                    1. Scan PCM24117
                  </span>
                  <span className="badge badge-alert">NSQ Alert</span>
                </div>
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
                  Runs real matcher → "Found in CDSCO NSQ list (Sep 2026)".
                </span>
              </button>

              <button type="button" className="card card-hover stack-sm" onClick={runScenario2} style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}>
                <div className="row-between">
                  <span className="row-wrap" style={{ fontWeight: 700 }}>
                    <ScanLine size={18} style={{ color: 'var(--info-blue)' }} />
                    2. Scan AMX25009
                  </span>
                  <span className="badge badge-info">No match</span>
                </div>
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
                  Runs real matcher → "No matching alert in loaded dataset (as of 25 Nov 2026)."
                </span>
              </button>

              <button type="button" className="card card-hover stack-sm" onClick={runScenario3} style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}>
                <div className="row-between">
                  <span className="row-wrap" style={{ fontWeight: 700 }}>
                    <Package size={18} style={{ color: 'var(--caution-amber)' }} />
                    3. Save MET24088 + Dec update
                  </span>
                  <span className="badge badge-caution">Recheck</span>
                </div>
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
                  Saves MET24088 under Nov 2026, imports Dec 2026 alerts, and automatically flags it.
                </span>
              </button>

              <button type="button" className="card card-hover stack-sm" onClick={runScenario4} style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}>
                <div className="row-between">
                  <span className="row-wrap" style={{ fontWeight: 700 }}>
                    <Building2 size={18} style={{ color: 'var(--primary)' }} />
                    4. Chemist CSV check
                  </span>
                  <span className="badge badge-lavender">Stock CSV</span>
                </div>
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
                  Loads Dec 2026 dataset and opens Chemist Mode for PCM24117, MET24088, VIT25001.
                </span>
              </button>

              <div className="card" style={{ background: 'var(--surface-subtle)' }}>
                <div className="row-between" style={{ fontSize: 'var(--text-sm)' }}>
                  <span className="row-wrap">
                    <CheckCircle2 size={16} style={{ color: 'var(--primary)' }} />
                    Active dataset: <strong>{dataset.snapshotDate}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => void resetToNov2026Baseline()}
                  >
                    <RotateCcw size={15} />
                    Reset v1
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media (min-width: 768px) {
          .judge-tour-fab {
            bottom: 1.25rem !important;
            right: 1.25rem !important;
          }
        }
      `}</style>
    </>
  );
};
