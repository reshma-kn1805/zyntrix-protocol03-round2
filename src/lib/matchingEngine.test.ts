import { describe, it, expect } from 'vitest';
import v1Raw from '../data/alerts-v1-nov2026.json';
import v2Raw from '../data/alerts-v2-dec2026.json';
import { AlertDataset } from '../types';
import {
  matchBatchAgainstDataset,
  normaliseBatch,
  computeTextSimilarity,
  areConfusionEquivalent,
  getConfusionSuggestions,
} from './matchingEngine';

const datasetV1 = v1Raw as AlertDataset;
const datasetV2 = v2Raw as AlertDataset;

describe('Dataset Integrity', () => {
  it('v1 includes PCM24117 and excludes AMX25009, MET24088, VIT25001', () => {
    const batches = datasetV1.alerts.map((a) => normaliseBatch(a.batchNo));
    expect(batches).toContain('PCM24117');
    expect(batches).not.toContain('AMX25009');
    expect(batches).not.toContain('MET24088');
    expect(batches).not.toContain('VIT25001');
    expect(datasetV1.alerts.length).toBeGreaterThanOrEqual(24);
  });

  it('v2 adds MET24088 and at least one SPURIOUS entry, still excludes AMX25009 and VIT25001', () => {
    const batches = datasetV2.alerts.map((a) => normaliseBatch(a.batchNo));
    expect(batches).toContain('PCM24117');
    expect(batches).toContain('MET24088');
    expect(batches).not.toContain('AMX25009');
    expect(batches).not.toContain('VIT25001');

    const v1Ids = new Set(datasetV1.alerts.map((a) => a.id));
    const added = datasetV2.alerts.filter((a) => !v1Ids.has(a.id));
    expect(added.some((a) => a.type === 'SPURIOUS')).toBe(true);
    expect(added.some((a) => a.batchNo === 'MET24088')).toBe(true);
  });

  it('all records carry the required Demo dataset source wording', () => {
    for (const a of [...datasetV1.alerts, ...datasetV2.alerts]) {
      expect(a.source).toBe('Demo dataset (modelled on CDSCO alerts)');
    }
  });
});

describe('Normalisation & Confusion Rules', () => {
  it('uppercases and strips spaces and hyphens', () => {
    expect(normaliseBatch('  pcm-24 117 ')).toBe('PCM24117');
    expect(normaliseBatch('amx 25-009')).toBe('AMX25009');
  });

  it('recognises only explicit confusion pairs (0/O, 1/I/L, 5/S, 8/B, 2/Z)', () => {
    expect(areConfusionEquivalent('0', 'O')).toBe(true);
    expect(areConfusionEquivalent('1', 'I')).toBe(true);
    expect(areConfusionEquivalent('1', 'L')).toBe(true);
    expect(areConfusionEquivalent('5', 'S')).toBe(true);
    expect(areConfusionEquivalent('8', 'B')).toBe(true);
    expect(areConfusionEquivalent('2', 'Z')).toBe(true);

    // Non-confusion pairs MUST be false
    expect(areConfusionEquivalent('7', '8')).toBe(false);
    expect(areConfusionEquivalent('3', '8')).toBe(false);
    expect(areConfusionEquivalent('P', 'R')).toBe(false);
    expect(areConfusionEquivalent('A', '4')).toBe(false);
  });

  it('provides swap suggestions for ambiguous characters', () => {
    expect(getConfusionSuggestions('1')).toEqual(['I', 'L']);
    expect(getConfusionSuggestions('O')).toEqual(['0']);
    expect(getConfusionSuggestions('P')).toEqual([]);
  });

  it('computes reasonable fuzzy text similarity', () => {
    expect(
      computeTextSimilarity('Paracetamol 500mg', 'Paracetamol Tablets IP 500 mg')
    ).toBeGreaterThanOrEqual(0.5);
    expect(
      computeTextSimilarity('Amoxicillin 500', 'Paracetamol Tablets IP 500 mg')
    ).toBeLessThan(0.45);
  });
});

describe('Four Mandatory Demo Scenarios', () => {
  it('Scenario 1: PCM24117 -> Found in CDSCO NSQ list (Sep 2026)', () => {
    const res = matchBatchAgainstDataset(
      {
        batchNo: 'PCM24117',
        product: 'Paracetamol Tablets IP 500 mg',
        manufacturer: 'Apexa Healthcare Pvt. Ltd.',
      },
      datasetV1
    );
    expect(res.status).toBe('ALERT_FOUND');
    expect(res.headline).toBe('Found in CDSCO NSQ list (Sep 2026)');
    expect(res.explanation.tier).toBe('exact');
    expect(res.explanation.productAgreed).toBe(true);
  });

  it('Scenario 2: AMX25009 -> No matching alert in loaded dataset (as of 25 Nov 2026).', () => {
    const res = matchBatchAgainstDataset(
      {
        batchNo: 'AMX25009',
        product: 'Amoxicillin Capsules IP 500 mg',
        manufacturer: 'Vervain BioLabs Ltd.',
      },
      datasetV1
    );
    expect(res.status).toBe('NO_MATCH');
    expect(res.headline).toBe('No matching alert in loaded dataset (as of 25 Nov 2026).');
  });

  it('Scenario 3: MET24088 is NO_MATCH in v1 and ALERT_FOUND after v2 update', () => {
    const before = matchBatchAgainstDataset(
      {
        batchNo: 'MET24088',
        product: 'Metformin Hydrochloride Tablets IP 500 mg',
        manufacturer: 'Novacure Formulations Pvt. Ltd.',
      },
      datasetV1
    );
    expect(before.status).toBe('NO_MATCH');

    const after = matchBatchAgainstDataset(
      {
        batchNo: 'MET24088',
        product: 'Metformin Hydrochloride Tablets IP 500 mg',
        manufacturer: 'Novacure Formulations Pvt. Ltd.',
      },
      datasetV2
    );
    expect(after.status).toBe('ALERT_FOUND');
    expect(after.alert?.alertMonth).toBe('Dec 2026');
    expect(after.alert?.type).toBe('NSQ');
  });

  it('Scenario 4: Invoice batches PCM24117, MET24088, VIT25001 yield 2 flagged in v2', () => {
    const rows = [
      {
        batchNo: 'PCM24117',
        product: 'Paracetamol Tablets IP 500 mg',
        manufacturer: 'Apexa Healthcare Pvt. Ltd.',
      },
      {
        batchNo: 'MET24088',
        product: 'Metformin Hydrochloride Tablets IP 500 mg',
        manufacturer: 'Novacure Formulations Pvt. Ltd.',
      },
      {
        batchNo: 'VIT25001',
        product: 'Multivitamin & Minerals Tablets',
        manufacturer: 'Solstice Remedies LLP',
      },
    ];
    const results = rows.map((r) => matchBatchAgainstDataset(r, datasetV2));
    const flagged = results.filter((r) => r.status === 'ALERT_FOUND');
    expect(flagged).toHaveLength(2);
    expect(results[2]?.status).toBe('NO_MATCH');
  });
});

describe('Matching Safety Guarantees', () => {
  it('never turns a confusion-pair OCR-normalised match into a confirmed ALERT_FOUND', () => {
    const cases = [
      'PCM24l17', // l -> 1
      'PCM24I17', // I -> 1
      'PCMZ4117', // Z -> 2
      'METZ4088', // Z -> 2
      'MET24O88', // O -> 0
      'MET240BB', // B -> 8 (2 substitutions)
      'OR525014', // 5 -> S
    ];

    for (const batchNo of cases) {
      const res = matchBatchAgainstDataset(
        {
          batchNo,
          product: 'Paracetamol Tablets IP 500 mg Metformin Hydrochloride Oral Rehydration',
          manufacturer: 'Apexa Healthcare Novacure Formulations',
        },
        datasetV2
      );
      expect(res.status).not.toBe('ALERT_FOUND');
      expect(res.status).toBe('POSSIBLE_MATCH');
      expect(res.headline).toBe('Possible match — verify with your pharmacist');
      expect(res.explanation.substitutions.length).toBeGreaterThan(0);
    }
  });

  it('rejects generic edit distance (non-confusion substitution) as NO_MATCH', () => {
    const res = matchBatchAgainstDataset(
      {
        batchNo: 'PCM24118', // 8 != 7 (NOT in confusion list)
        product: 'Paracetamol Tablets IP 500 mg',
        manufacturer: 'Apexa Healthcare Pvt. Ltd.',
      },
      datasetV1
    );
    expect(res.status).toBe('NO_MATCH');
    expect(res.explanation.tier).toBe('none');
  });

  it('rejects 1-character extra/missing length mismatch as NO_MATCH', () => {
    const res = matchBatchAgainstDataset(
      {
        batchNo: 'PCM2411',
        product: 'Paracetamol Tablets IP 500 mg',
        manufacturer: 'Apexa Healthcare Pvt. Ltd.',
      },
      datasetV1
    );
    expect(res.status).toBe('NO_MATCH');
  });

  it('demotes exact batch match to POSSIBLE_MATCH when product and manufacturer disagree', () => {
    const res = matchBatchAgainstDataset(
      {
        batchNo: 'PCM24117',
        product: 'Cefixime Oral Suspension 50 mg',
        manufacturer: 'Unrelated Pharma Corp',
      },
      datasetV1
    );
    expect(res.status).toBe('POSSIBLE_MATCH');
    expect(res.explanation.tier).toBe('exact');
  });

  it('demotes exact batch match to POSSIBLE_MATCH when both product and manufacturer are blank', () => {
    const res = matchBatchAgainstDataset(
      { batchNo: 'PCM24117', product: '', manufacturer: '' },
      datasetV1
    );
    expect(res.status).toBe('POSSIBLE_MATCH');
    expect(res.explanation.tier).toBe('exact');
  });

  it('confirms exact batch match when manufacturer agrees even if product is abbreviated', () => {
    const res = matchBatchAgainstDataset(
      {
        batchNo: 'PCM24117',
        product: '',
        manufacturer: 'Apexa Healthcare',
      },
      datasetV1
    );
    expect(res.status).toBe('ALERT_FOUND');
    expect(res.explanation.manufacturerAgreed).toBe(true);
  });

  it('normalises hyphens and spaces cleanly before matching', () => {
    const res = matchBatchAgainstDataset(
      {
        batchNo: 'pcm - 24 117',
        product: 'Paracetamol 500',
        manufacturer: '',
      },
      datasetV1
    );
    expect(res.status).toBe('ALERT_FOUND');
    expect(res.explanation.inputNormalised).toBe('PCM24117');
  });

  it('reports exact character substitution positions for Match Explainer', () => {
    const res = matchBatchAgainstDataset(
      {
        batchNo: 'PCM24l17',
        product: 'Paracetamol Tablets IP 500 mg',
        manufacturer: 'Apexa Healthcare Pvt. Ltd.',
      },
      datasetV1
    );
    expect(res.status).toBe('POSSIBLE_MATCH');
    expect(res.explanation.substitutions).toEqual([
      expect.objectContaining({
        position: 6,
        from: 'l',
        to: '1',
      }),
    ]);
  });
});

