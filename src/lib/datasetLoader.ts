import Papa from 'papaparse';
import { AlertDataset, AlertRecord, AlertType } from '../types';
import { COPY } from '../config/copy';
import { normaliseBatch } from './matchingEngine';

export interface DatasetValidationResult {
  ok: boolean;
  dataset?: AlertDataset;
  error?: string;
}

function isValidAlertType(t: unknown): t is AlertType {
  return t === 'NSQ' || t === 'SPURIOUS';
}

function validateAlertRecord(item: unknown, index: number): { ok: true; record: AlertRecord } | { ok: false; error: string } {
  if (!item || typeof item !== 'object') {
    return { ok: false, error: `Row ${index + 1}: record is not an object.` };
  }
  const obj = item as Record<string, unknown>;
  const batchNo = String(obj.batchNo ?? obj.batch ?? '').trim();
  const product = String(obj.product ?? '').trim();
  const manufacturer = String(obj.manufacturer ?? '').trim();
  const rawType = String(obj.type ?? 'NSQ').trim().toUpperCase();

  if (!batchNo) return { ok: false, error: `Row ${index + 1}: missing required "batchNo".` };
  if (!product) return { ok: false, error: `Row ${index + 1}: missing required "product".` };
  if (!isValidAlertType(rawType)) {
    return { ok: false, error: `Row ${index + 1}: "type" must be NSQ or SPURIOUS (got "${rawType}").` };
  }

  const publishedDate = String(obj.publishedDate ?? new Date().toISOString().slice(0, 10)).trim();
  const alertMonth = String(obj.alertMonth ?? 'Custom').trim();
  const source = String(obj.source ?? COPY.sourceField).trim();
  const note = String(obj.note ?? `${COPY.demoBadge} — ${COPY.notOfficialNote}.`).trim();
  const id = String(obj.id ?? `IMP-${rawType}-${normaliseBatch(batchNo)}-${index + 1}`).trim();

  return {
    ok: true,
    record: {
      id,
      type: rawType,
      batchNo: normaliseBatch(batchNo),
      product,
      manufacturer: manufacturer || 'Unknown Manufacturer',
      alertMonth,
      publishedDate,
      source,
      note,
      isDemo: obj.isDemo !== undefined ? Boolean(obj.isDemo) : true,
    },
  };
}

export function parseAndValidateAlertJson(text: string): DatasetValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON file: ${err instanceof Error ? err.message : 'could not parse JSON'}.`,
    };
  }

  if (Array.isArray(parsed)) {
    const records: AlertRecord[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const check = validateAlertRecord(parsed[i], i);
      if (!check.ok) return { ok: false, error: check.error };
      records.push(check.record);
    }
    if (records.length === 0) {
      return { ok: false, error: 'JSON dataset contains zero alert records.' };
    }
    const today = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    return {
      ok: true,
      dataset: {
        version: `import-${Date.now()}`,
        label: `Imported Alerts - ${today}`,
        snapshotDate: today,
        publishedAt: new Date().toISOString().slice(0, 10),
        source: COPY.sourceField,
        isDemo: true,
        alerts: records,
      },
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'JSON must be an object with an "alerts" array or a plain array of alert records.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.alerts)) {
    return { ok: false, error: 'Dataset JSON is missing the required "alerts" array.' };
  }
  if (obj.alerts.length === 0) {
    return { ok: false, error: 'Dataset JSON "alerts" array is empty.' };
  }

  const records: AlertRecord[] = [];
  for (let i = 0; i < obj.alerts.length; i++) {
    const check = validateAlertRecord(obj.alerts[i], i);
    if (!check.ok) return { ok: false, error: check.error };
    records.push(check.record);
  }

  const snapshotDate = String(obj.snapshotDate ?? 'Imported Snapshot').trim();
  return {
    ok: true,
    dataset: {
      version: String(obj.version ?? `import-${Date.now()}`).trim(),
      label: String(obj.label ?? `CDSCO Alerts - ${snapshotDate}`).trim(),
      snapshotDate,
      publishedAt: String(obj.publishedAt ?? new Date().toISOString().slice(0, 10)).trim(),
      source: String(obj.source ?? COPY.sourceField).trim(),
      isDemo: obj.isDemo !== undefined ? Boolean(obj.isDemo) : true,
      alerts: records,
    },
  };
}

export function parseAndValidateAlertCsv(text: string): DatasetValidationResult {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  if (result.errors.length > 0 && result.data.length === 0) {
    return { ok: false, error: `Malformed CSV: ${result.errors[0]?.message ?? 'parse error'}.` };
  }
  if (result.data.length === 0) {
    return { ok: false, error: 'CSV file contains no alert rows.' };
  }

  const records: AlertRecord[] = [];
  for (let i = 0; i < result.data.length; i++) {
    const row = result.data[i];
    if (!row) continue;
    const normalizedRow: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      normalizedRow[k.toLowerCase()] = String(v ?? '').trim();
    }
    const check = validateAlertRecord(
      {
        id: normalizedRow.id,
        type: normalizedRow.type || 'NSQ',
        batchNo: normalizedRow.batchno || normalizedRow.batch || normalizedRow.batch_no,
        product: normalizedRow.product || normalizedRow.medicine,
        manufacturer: normalizedRow.manufacturer || normalizedRow.company,
        alertMonth: normalizedRow.alertmonth || normalizedRow.month || 'Imported',
        publishedDate: normalizedRow.publisheddate || normalizedRow.date,
        source: normalizedRow.source || COPY.sourceField,
        note: normalizedRow.note,
      },
      i
    );
    if (!check.ok) return { ok: false, error: check.error };
    records.push(check.record);
  }

  const today = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return {
    ok: true,
    dataset: {
      version: `csv-import-${Date.now()}`,
      label: `CDSCO Alerts - ${today}`,
      snapshotDate: today,
      publishedAt: new Date().toISOString().slice(0, 10),
      source: COPY.sourceField,
      isDemo: true,
      alerts: records,
    },
  };
}

export function computeDatasetDiff(prev: AlertDataset, next: AlertDataset): {
  newAlerts: AlertRecord[];
  removedAlerts: AlertRecord[];
} {
  const prevKeys = new Set(prev.alerts.map((a) => `${normaliseBatch(a.batchNo)}:${a.type}`));
  const nextKeys = new Set(next.alerts.map((a) => `${normaliseBatch(a.batchNo)}:${a.type}`));

  const newAlerts = next.alerts.filter((a) => !prevKeys.has(`${normaliseBatch(a.batchNo)}:${a.type}`));
  const removedAlerts = prev.alerts.filter((a) => !nextKeys.has(`${normaliseBatch(a.batchNo)}:${a.type}`));

  return { newAlerts, removedAlerts };
}

