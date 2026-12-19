import { describe, it, expect } from 'vitest';
import v1Raw from '../data/alerts-v1-nov2026.json';
import v2Raw from '../data/alerts-v2-dec2026.json';
import { AlertDataset } from '../types';
import {
  computeDatasetDiff,
  parseAndValidateAlertCsv,
  parseAndValidateAlertJson,
} from './datasetLoader';

const v1 = v1Raw as AlertDataset;
const v2 = v2Raw as AlertDataset;

describe('Dataset Loader Validation', () => {
  it('accepts valid JSON dataset object and array formats', () => {
    const objRes = parseAndValidateAlertJson(JSON.stringify(v1));
    expect(objRes.ok).toBe(true);
    expect(objRes.dataset?.alerts.length).toBe(25);

    const arrRes = parseAndValidateAlertJson(JSON.stringify([v1.alerts[0]]));
    expect(arrRes.ok).toBe(true);
    expect(arrRes.dataset?.alerts.length).toBe(1);
    expect(arrRes.dataset?.alerts[0]?.batchNo).toBe('PCM24117');
  });

  it('rejects malformed JSON cleanly', () => {
    const res = parseAndValidateAlertJson('{ not valid json');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('Invalid JSON');
  });

  it('rejects JSON missing alerts array or empty alerts', () => {
    expect(parseAndValidateAlertJson('{"foo":"bar"}').ok).toBe(false);
    expect(parseAndValidateAlertJson('{"alerts":[]}').ok).toBe(false);
  });

  it('rejects invalid alert type or missing batchNo', () => {
    const badType = parseAndValidateAlertJson(
      JSON.stringify({
        alerts: [{ batchNo: 'ABC12345', product: 'Test Med', type: 'UNKNOWN' }],
      })
    );
    expect(badType.ok).toBe(false);
    expect(badType.error).toContain('NSQ or SPURIOUS');

    const noBatch = parseAndValidateAlertJson(
      JSON.stringify({ alerts: [{ product: 'Test Med', type: 'NSQ' }] })
    );
    expect(noBatch.ok).toBe(false);
    expect(noBatch.error).toContain('batchNo');
  });

  it('accepts valid CSV alerts and rejects empty/malformed CSV', () => {
    const csv = [
      'type,batchNo,product,manufacturer,alertMonth',
      'NSQ,MET24088,Metformin Tablets IP 500 mg,Novacure Formulations,Dec 2026',
      'SPURIOUS,AZM25104,Azithromycin Tablets IP 500 mg,Vervain BioLabs,Dec 2026',
    ].join('\n');
    const res = parseAndValidateAlertCsv(csv);
    expect(res.ok).toBe(true);
    expect(res.dataset?.alerts.length).toBe(2);
    expect(res.dataset?.alerts[1]?.type).toBe('SPURIOUS');

    expect(parseAndValidateAlertCsv('').ok).toBe(false);
    expect(parseAndValidateAlertCsv('type,batchNo,product\nNSQ,,Missing Batch').ok).toBe(false);
  });

  it('computes exact diff between v1 and v2 (5 new Dec 2026 alerts)', () => {
    const diff = computeDatasetDiff(v1, v2);
    expect(diff.newAlerts.length).toBe(5);
    expect(diff.removedAlerts.length).toBe(0);
    expect(diff.newAlerts.some((a) => a.batchNo === 'MET24088')).toBe(true);
    expect(diff.newAlerts.some((a) => a.type === 'SPURIOUS')).toBe(true);
  });
});
