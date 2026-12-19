import { describe, it, expect } from 'vitest';
import { parseMedicineLabelText } from './labelParser';
import { parseLabelDate, getExpiryInfo, validateMfgPrecedesExp } from './dateUtils';

describe('Label Parser', () => {
  it('parses B.No, Mfg, Exp (MM/YYYY), product, and manufacturer cleanly', () => {
    const sample = `
      Rx IP 10 Tablets
      Paracetamol Tablets IP 500 mg
      Each uncoated tablet contains Paracetamol IP 500 mg
      Mfg. by: Apexa Healthcare Pvt. Ltd.
      B.No.   PCM24117
      Mfg.    04/2024
      Exp.    03/2027
    `;
    const res = parseMedicineLabelText(sample, 88);
    expect(res.fields.batchNo).toBe('PCM24117');
    expect(res.fields.mfgDate).toBe('04/2024');
    expect(res.fields.expDate).toBe('03/2027');
    expect(res.fields.product).toContain('Paracetamol Tablets IP 500 mg');
    expect(res.fields.manufacturer).toContain('Apexa Healthcare');
    expect(res.needsReview).toBe(false);
  });

  it('parses Batch No, MMM YYYY and DD/MM/YYYY formats', () => {
    const sample = `
      Metformin Hydrochloride Tablets IP 500 mg
      Manufactured by: Novacure Formulations Pvt. Ltd.
      Batch No: MET-24088
      Mfd Date: Aug 2024
      Expiry Date: 31/07/2027
    `;
    const res = parseMedicineLabelText(sample, 80);
    expect(res.fields.batchNo).toBe('MET24088');
    expect(res.fields.mfgDate).toBe('Aug 2024');
    expect(res.fields.expDate).toBe('31/07/2027');
  });

  it('flags low confidence scans for review', () => {
    const res = parseMedicineLabelText('blurry text no batch', 40);
    expect(res.needsReview).toBe(true);
    expect(res.fields.batchNo).toBe('');
  });

  it('parses actual Tesseract.js offline OCR output for all 3 demo strips', () => {
    const pcmOcr = `|
Rx IP 10 Tablets
Paracetamol Tablets IP 500 mg
Each uncoated tablet contains Paracetamol IP 500 mg
Mfg. by: Apexa Healthcare Pvt. Ltd.
B.No. PCM24117
Mfg. 04/2024 MRP Rs. 28.50
Exp. 03/2027 (nel of altres)`;
    const p1 = parseMedicineLabelText(pcmOcr, 90);
    expect(p1.fields.batchNo).toBe('PCM24117');
    expect(p1.fields.mfgDate).toBe('04/2024');
    expect(p1.fields.expDate).toBe('03/2027');
    expect(p1.fields.product).toBe('Paracetamol Tablets IP 500 mg');
    expect(p1.fields.manufacturer).toContain('Apexa Healthcare');

    const amxOcr = `Rx IP 10 Tablets
Amoxicillin Capsules IP 500 mg
Mfg. by: Vervain BioLabs Ltd.
B.No. AMX25009
Mfg. 01/2025 MRP Rs. 112.00
Exp. 12/2027 (nel of altres)`;
    const p2 = parseMedicineLabelText(amxOcr, 90);
    expect(p2.fields.batchNo).toBe('AMX25009');
    expect(p2.fields.mfgDate).toBe('01/2025');
    expect(p2.fields.expDate).toBe('12/2027');
    expect(p2.fields.product).toBe('Amoxicillin Capsules IP 500 mg');

    const metOcr = `Rx IP 10 Tablets
Metformin Hydrochloride Tablets IP 500 mg
Mfg. by: Novacure Formulations Pvt. Ltd.
B.No. MET24088
Mfg. 08/2024 MRP Rs. 46.00
Exp. 07/2027 (nel of altres)`;
    const p3 = parseMedicineLabelText(metOcr, 89);
    expect(p3.fields.batchNo).toBe('MET24088');
    expect(p3.fields.mfgDate).toBe('08/2024');
    expect(p3.fields.expDate).toBe('07/2027');
    expect(p3.fields.product).toBe('Metformin Hydrochloride Tablets IP 500 mg');
  });
});

describe('Date Utils', () => {
  it('parses MM/YYYY, MMM YYYY, and DD/MM/YYYY', () => {
    const d1 = parseLabelDate('04/2024');
    expect(d1?.getFullYear()).toBe(2024);
    expect(d1?.getMonth()).toBe(3);

    const d2 = parseLabelDate('Dec 2026', true);
    expect(d2?.getFullYear()).toBe(2026);
    expect(d2?.getMonth()).toBe(11);
    expect(d2?.getDate()).toBe(31);

    const d3 = parseLabelDate('18/09/2026');
    expect(d3?.getFullYear()).toBe(2026);
    expect(d3?.getMonth()).toBe(8);
    expect(d3?.getDate()).toBe(18);
  });

  it('detects expired and expiring within 90 days', () => {
    const ref = new Date('2026-12-19T00:00:00Z');
    expect(getExpiryInfo('10/2026', ref).state).toBe('expired');
    expect(getExpiryInfo('02/2027', ref).state).toBe('expiring-soon');
    expect(getExpiryInfo('12/2027', ref).state).toBe('valid');
  });

  it('validates Mfg precedes Exp', () => {
    expect(validateMfgPrecedesExp('04/2024', '03/2027')).toBeNull();
    expect(validateMfgPrecedesExp('08/2027', '03/2026')).toBeTruthy();
  });
});

