import { FieldConfidence, ScanFields } from '../types';
import { normaliseBatch } from './matchingEngine';

export interface ParsedLabelResult {
  fields: ScanFields;
  confidence: FieldConfidence;
  rawText: string;
  needsReview: boolean;
}

const DATE_PATTERN =
  /(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}[./-]\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\s.,/-]+\d{2,4})/i;

function cleanLineValue(val: string): string {
  return val
    .replace(/^[:.;=\-\s]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Extract batch number, Mfg date, Exp date, product name, and manufacturer from OCR text.
 * Supports "B.No", "Batch No", "B. No.", "Batch:", "Mfg", "Mfd", "Exp", "Expiry",
 * and formats MM/YYYY, MMM YYYY, DD/MM/YYYY.
 */
export function parseMedicineLabelText(
  rawText: string,
  overallConfidence = 80
): ParsedLabelResult {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let batchNo = '';
  let mfgDate = '';
  let expDate = '';
  let product = '';
  let manufacturer = '';

  let batchConf = 0;
  let mfgConf = 0;
  let expConf = 0;
  let prodConf = 0;
  let mfrConf = 0;

  for (const line of lines) {
    // Batch number extraction
    if (!batchNo) {
      const batchMatch = line.match(
        /(?:B\.?\s*No\.?|Batch\s*No\.?|Batch\s*Number|Batch|Lot\s*No\.?)\s*[:.#=\-]?\s*([A-Za-z0-9][A-Za-z0-9\-/]{3,16})/i
      );
      if (batchMatch?.[1]) {
        batchNo = normaliseBatch(batchMatch[1].split(/\s+/)[0] ?? '');
        batchConf = Math.min(98, Math.round(overallConfidence * 1.02));
      }
    }

    // Manufacturing date
    if (!mfgDate && /(?:Mfg\.?|Mfd\.?|Manuf\.?|Date\s*of\s*Mfg)/i.test(line) && !/Mfg\.?\s*by/i.test(line)) {
      const afterLabel = line.replace(/.*?(?:Mfg\.?|Mfd\.?|Manuf\.?|Date\s*of\s*Mfg)(?:\s*Date)?[:.\s-]*/i, '');
      const dm = afterLabel.match(DATE_PATTERN);
      if (dm?.[1]) {
        mfgDate = dm[1].trim();
        mfgConf = Math.min(96, Math.round(overallConfidence));
      }
    }

    // Expiry date
    if (!expDate && /(?:Exp\.?|Expiry|Use\s*Before|Best\s*Before)/i.test(line)) {
      const afterLabel = line.replace(/.*?(?:Exp\.?|Expiry|Use\s*Before|Best\s*Before)(?:\s*Date)?[:.\s-]*/i, '');
      const dm = afterLabel.match(DATE_PATTERN);
      if (dm?.[1]) {
        expDate = dm[1].trim();
        expConf = Math.min(96, Math.round(overallConfidence));
      }
    }

    // Manufacturer ("Mfg. by:", "Manufactured by:", "Mkt. by:")
    if (!manufacturer) {
      const mfrMatch = line.match(/(?:Mfg\.?\s*by|Manufactured\s*by|Marketed\s*by|Mkt\.?\s*by)\s*[:.\-]?\s*(.+)/i);
      if (mfrMatch?.[1]) {
        manufacturer = cleanLineValue(mfrMatch[1]).replace(/[,;.]$/, '');
        mfrConf = Math.min(94, Math.round(overallConfidence * 0.96));
      }
    }

    // Product name heuristic: line containing dosage / form keywords
    if (
      !product &&
      /(?:Tablets?|Capsules?|Syrup|Suspension|Solution|Powder|Injection|Cream|Drops|IP|BP|USP|\d+\s*(?:mg|ml|mcg|g))\b/i.test(
        line
      ) &&
      !/^Each\s+/i.test(line) &&
      !/^Rx\b/i.test(line) &&
      !/DEMO\s*\/\s*SAMPLE/i.test(line) &&
      !/(?:Mfg\.?\s*by|Manufactured|MRP|Rs\.|B\.No|Batch|Fictional sample)/i.test(line) &&
      line.length >= 8 &&
      line.length <= 90
    ) {
      product = cleanLineValue(line);
      prodConf = Math.min(94, Math.round(overallConfidence * 0.95));
    }
  }

  // Fallback: look for standalone batch-like alphanumeric token (e.g. PCM24117)
  if (!batchNo) {
    const tokenMatch = rawText.match(/\b([A-Z]{2,4}[0-9OIlSBZ]{4,8})\b/);
    if (tokenMatch?.[1]) {
      batchNo = normaliseBatch(tokenMatch[1]);
      batchConf = Math.max(35, Math.round(overallConfidence * 0.65));
    }
  }

  const fields: ScanFields = { batchNo, product, manufacturer, mfgDate, expDate };
  const confidence: FieldConfidence = {
    batchNo: batchNo ? batchConf : 0,
    product: product ? prodConf : 0,
    manufacturer: manufacturer ? mfrConf : 0,
    mfgDate: mfgDate ? mfgConf : 0,
    expDate: expDate ? expConf : 0,
  };

  const needsReview =
    !batchNo || overallConfidence < 65 || batchConf < 65 || !product;

  return { fields, confidence, rawText, needsReview };
}
