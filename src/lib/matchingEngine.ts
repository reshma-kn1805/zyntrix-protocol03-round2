import {
  AlertDataset,
  AlertRecord,
  CharComparisonTile,
  CharSubstitution,
  MatchExplanation,
  MatchResult,
  ScanFields,
} from '../types';
import { COPY } from '../config/copy';

/**
 * ONLY substitutions from this explicit OCR confusion list may ever count as
 * OCR-normalised or near-matches. Generic edit distance is strictly forbidden.
 * Groups: (0/O), (1/I/L), (5/S), (8/B), (2/Z)
 */
export const CONFUSION_GROUPS: readonly (readonly string[])[] = [
  ['0', 'O'],
  ['1', 'I', 'L'],
  ['5', 'S'],
  ['8', 'B'],
  ['2', 'Z'],
];

const CHAR_TO_CANONICAL: Record<string, string> = {
  '0': '0',
  O: '0',
  '1': '1',
  I: '1',
  L: '1',
  '5': '5',
  S: '5',
  '8': '8',
  B: '8',
  '2': '2',
  Z: '2',
};

const STOP_WORDS = new Set([
  'IP',
  'BP',
  'USP',
  'TABLET',
  'TABLETS',
  'CAPSULE',
  'CAPSULES',
  'TAB',
  'TABS',
  'CAP',
  'CAPS',
  'SYRUP',
  'SOLUTION',
  'POWDER',
  'MG',
  'ML',
  'PVT',
  'LTD',
  'LLP',
  'PRIVATE',
  'LIMITED',
  'AND',
  'OF',
  'IN',
  'FOR',
  'WITH',
]);

/** Uppercase and strip spaces and hyphens */
export function normaliseBatch(raw: string): string {
  return (raw || '').toUpperCase().replace(/[\s-]+/g, '').trim();
}

/** Canonical confusion-map form (only for checking OCR confusion-pair equivalence) */
export function canonicaliseConfusion(normalised: string): string {
  return normalised
    .split('')
    .map((ch) => CHAR_TO_CANONICAL[ch] ?? ch)
    .join('');
}

export function areConfusionEquivalent(a: string, b: string): boolean {
  if (a === b) return true;
  const ca = CHAR_TO_CANONICAL[a];
  const cb = CHAR_TO_CANONICAL[b];
  return Boolean(ca && cb && ca === cb);
}

/** Get suggested swap characters for an ambiguous OCR character */
export function getConfusionSuggestions(ch: string): string[] {
  const upper = ch.toUpperCase();
  const group = CONFUSION_GROUPS.find((g) => g.includes(upper));
  if (!group) return [];
  return group.filter((c) => c !== upper);
}

/** Find ambiguous character positions inside a batch string for Review UI */
export function findAmbiguousPositions(
  batchNo: string
): Array<{ index: number; char: string; suggestions: string[] }> {
  const result: Array<{ index: number; char: string; suggestions: string[] }> = [];
  for (let i = 0; i < batchNo.length; i++) {
    const ch = batchNo[i];
    if (!ch) continue;
    const suggestions = getConfusionSuggestions(ch);
    if (suggestions.length > 0) {
      result.push({ index: i, char: ch, suggestions });
    }
  }
  return result;
}

/** Clean text for fuzzy similarity comparison */
function tokenise(text: string): string[] {
  return (text || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function charBigrams(text: string): Set<string> {
  const clean = (text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const set = new Set<string>();
  if (clean.length < 2) {
    if (clean.length === 1) set.add(clean);
    return set;
  }
  for (let i = 0; i < clean.length - 1; i++) {
    set.add(clean.slice(i, i + 2));
  }
  return set;
}

/**
 * Computes fuzzy similarity (0..1) combining Dice bigram overlap and token overlap.
 */
export function computeTextSimilarity(a: string, b: string): number {
  const rawA = (a || '').trim();
  const rawB = (b || '').trim();
  if (!rawA || !rawB) return 0;

  if (rawA.toUpperCase() === rawB.toUpperCase()) return 1;

  const bigA = charBigrams(rawA);
  const bigB = charBigrams(rawB);
  let bigramOverlap = 0;
  for (const bg of bigA) {
    if (bigB.has(bg)) bigramOverlap++;
  }
  const dice = bigA.size + bigB.size > 0 ? (2 * bigramOverlap) / (bigA.size + bigB.size) : 0;

  const tokA = tokenise(rawA);
  const tokB = tokenise(rawB);
  let tokenScore = 0;
  if (tokA.length > 0 && tokB.length > 0) {
    let hits = 0;
    for (const ta of tokA) {
      if (tokB.some((tb) => tb === ta || tb.startsWith(ta) || ta.startsWith(tb))) {
        hits++;
      }
    }
    tokenScore = hits / Math.min(tokA.length, tokB.length);
  }

  return Math.min(1, Number((dice * 0.45 + tokenScore * 0.55).toFixed(3)));
}

/** Compare two normalised batch strings strictly using confusion pairs */
function compareBatches(
  inputRaw: string,
  inputNorm: string,
  targetNorm: string
): {
  compatible: boolean;
  isExact: boolean;
  isDirectionalOcr: boolean;
  substitutions: CharSubstitution[];
  tiles: CharComparisonTile[];
} {
  if (inputNorm.length === 0 || inputNorm.length !== targetNorm.length) {
    return {
      compatible: false,
      isExact: false,
      isDirectionalOcr: false,
      substitutions: [],
      tiles: inputNorm.split('').map((c, idx) => ({
        position: idx + 1,
        inputChar: c,
        targetChar: targetNorm[idx] ?? '?',
        kind: c === targetNorm[idx] ? 'exact' : 'mismatch',
      })),
    };
  }

  const substitutions: CharSubstitution[] = [];
  const tiles: CharComparisonTile[] = [];
  let allDirectionalOcr = true;
  // Build raw character map ignoring spaces/hyphens so we can show lowercase 'l -> 1'
  const rawCompact = (inputRaw || '').replace(/[\s-]+/g, '').trim();

  for (let i = 0; i < inputNorm.length; i++) {
    const ic = inputNorm[i] ?? '';
    const tc = targetNorm[i] ?? '';
    const rawCh = rawCompact[i] ?? ic;

    if (ic === tc) {
      tiles.push({ position: i + 1, inputChar: rawCh, targetChar: tc, kind: 'exact' });
    } else if (areConfusionEquivalent(ic, tc)) {
      const isLetterToDigit = /[A-Z]/.test(ic) && /[0-9]/.test(tc);
      const isDigitToLetter = /[0-9]/.test(ic) && /[A-Z]/.test(tc);
      if (!isLetterToDigit && !isDigitToLetter) {
        allDirectionalOcr = false;
      }
      // Classic OCR normalisation: letter read instead of digit in the numeric tail
      // or digit read instead of letter in the prefix
      const appearsInNumericPosition =
        i > 0 && /[0-9]/.test(targetNorm[i - 1] ?? '') || (i < targetNorm.length - 1 && /[0-9]/.test(targetNorm[i + 1] ?? ''));
      if (!(isLetterToDigit && appearsInNumericPosition)) {
        allDirectionalOcr = false;
      }

      substitutions.push({
        position: i + 1,
        from: rawCh,
        to: tc,
        reason: `${rawCh} → ${tc} at position ${i + 1} (confusion pair)`,
      });
      tiles.push({
        position: i + 1,
        inputChar: rawCh,
        targetChar: tc,
        kind: 'substituted',
      });
    } else {
      return {
        compatible: false,
        isExact: false,
        isDirectionalOcr: false,
        substitutions: [],
        tiles: [],
      };
    }
  }

  return {
    compatible: true,
    isExact: substitutions.length === 0,
    isDirectionalOcr: substitutions.length > 0 && allDirectionalOcr,
    substitutions,
    tiles,
  };
}

function formatAlertHeadline(alert: AlertRecord): string {
  const listName = alert.type === 'SPURIOUS' ? 'CDSCO Spurious list' : 'CDSCO NSQ list';
  return `Found in ${listName} (${alert.alertMonth})`;
}

export const PRODUCT_AGREE_THRESHOLD = 0.45;
export const MANUFACTURER_AGREE_THRESHOLD = 0.45;

/**
 * Pure matching engine for BatchGuard.
 * Safety invariants:
 *  1. Near-matches / confusion-pair matches NEVER become ALERT_FOUND.
 *  2. Generic edit distance is NEVER used.
 *  3. ALERT_FOUND requires an exact batch match PLUS product or manufacturer agreement.
 *  4. Unmatched medicines NEVER use safe/clear wording.
 */
export function matchBatchAgainstDataset(
  fields: Pick<ScanFields, 'batchNo' | 'product' | 'manufacturer'>,
  dataset: AlertDataset
): MatchResult {
  const inputRaw = fields.batchNo ?? '';
  const inputNorm = normaliseBatch(inputRaw);
  const inputProduct = (fields.product ?? '').trim();
  const inputManufacturer = (fields.manufacturer ?? '').trim();
  const hasMetadata = inputProduct.length > 0 || inputManufacturer.length > 0;

  if (!inputNorm) {
    return {
      status: 'NO_MATCH',
      headline: COPY.noMatchExact(dataset.snapshotDate),
      datasetSnapshot: dataset.snapshotDate,
      explanation: {
        inputRaw,
        inputNormalised: '',
        tier: 'none',
        substitutions: [],
        tiles: [],
        productSimilarity: 0,
        manufacturerSimilarity: 0,
        productAgreed: false,
        manufacturerAgreed: false,
        reason: 'No batch number provided to check.',
      },
    };
  }

  // 1. Check for exact matches first
  const exactMatches: AlertRecord[] = [];
  const nearCandidates: Array<{
    alert: AlertRecord;
    isDirectionalOcr: boolean;
    substitutions: CharSubstitution[];
    tiles: CharComparisonTile[];
    productSimilarity: number;
    manufacturerSimilarity: number;
    productAgreed: boolean;
    manufacturerAgreed: boolean;
  }> = [];

  for (const alert of dataset.alerts) {
    const targetNorm = normaliseBatch(alert.batchNo);
    const cmp = compareBatches(inputRaw, inputNorm, targetNorm);
    if (!cmp.compatible) continue;

    const productSimilarity = computeTextSimilarity(inputProduct, alert.product);
    const manufacturerSimilarity = computeTextSimilarity(inputManufacturer, alert.manufacturer);
    const productAgreed = inputProduct.length > 0 && productSimilarity >= PRODUCT_AGREE_THRESHOLD;
    const manufacturerAgreed =
      inputManufacturer.length > 0 && manufacturerSimilarity >= MANUFACTURER_AGREE_THRESHOLD;

    if (cmp.isExact) {
      exactMatches.push(alert);
    } else if (cmp.substitutions.length <= 2) {
      // Strictly max 2 confusion-pair substitutions (0/O, 1/I/L, 5/S, 8/B, 2/Z)
      nearCandidates.push({
        alert,
        isDirectionalOcr: cmp.isDirectionalOcr,
        substitutions: cmp.substitutions,
        tiles: cmp.tiles,
        productSimilarity,
        manufacturerSimilarity,
        productAgreed,
        manufacturerAgreed,
      });
    }
  }

  if (exactMatches.length > 0) {
    // Score exact matches by product + manufacturer agreement
    const scored = exactMatches
      .map((alert) => {
        const productSimilarity = computeTextSimilarity(inputProduct, alert.product);
        const manufacturerSimilarity = computeTextSimilarity(inputManufacturer, alert.manufacturer);
        const productAgreed =
          inputProduct.length > 0 && productSimilarity >= PRODUCT_AGREE_THRESHOLD;
        const manufacturerAgreed =
          inputManufacturer.length > 0 && manufacturerSimilarity >= MANUFACTURER_AGREE_THRESHOLD;
        return {
          alert,
          productSimilarity,
          manufacturerSimilarity,
          productAgreed,
          manufacturerAgreed,
          combined: productSimilarity + manufacturerSimilarity,
        };
      })
      .sort((a, b) => b.combined - a.combined);

    const best = scored[0]!;
    const targetNorm = normaliseBatch(best.alert.batchNo);
    const tiles: CharComparisonTile[] = inputNorm.split('').map((c, idx) => ({
      position: idx + 1,
      inputChar: c,
      targetChar: targetNorm[idx] ?? c,
      kind: 'exact',
    }));

    const explanationBase: Omit<MatchExplanation, 'reason'> = {
      inputRaw,
      inputNormalised: inputNorm,
      targetBatchRaw: best.alert.batchNo,
      targetBatchNormalised: targetNorm,
      tier: 'exact',
      substitutions: [],
      tiles,
      productSimilarity: best.productSimilarity,
      manufacturerSimilarity: best.manufacturerSimilarity,
      productAgreed: best.productAgreed,
      manufacturerAgreed: best.manufacturerAgreed,
    };

    // Confirmed alert requires exact batch match PLUS product OR manufacturer agreement
    if (best.productAgreed || best.manufacturerAgreed) {
      const agreedParts: string[] = [];
      if (best.productAgreed) agreedParts.push('product name');
      if (best.manufacturerAgreed) agreedParts.push('manufacturer');
      return {
        status: 'ALERT_FOUND',
        headline: formatAlertHeadline(best.alert),
        alert: best.alert,
        candidateAlerts: exactMatches,
        datasetSnapshot: dataset.snapshotDate,
        explanation: {
          ...explanationBase,
          reason: `Exact batch match confirmed with ${agreedParts.join(' and ')} agreement.`,
        },
      };
    }

    // Exact batch matched, but no product/manufacturer confirmation (either missing or mismatched)
    const reason = hasMetadata
      ? 'Exact batch number matches an alert record, but the entered product and manufacturer do not match strongly enough to confirm. Verify the printed strip with your pharmacist.'
      : 'Exact batch number matches an alert record, but product and manufacturer details were not provided to confirm. Verify against the printed strip with your pharmacist.';

    return {
      status: 'POSSIBLE_MATCH',
      headline: COPY.possibleMatchBanner,
      alert: best.alert,
      candidateAlerts: exactMatches,
      datasetSnapshot: dataset.snapshotDate,
      explanation: {
        ...explanationBase,
        reason,
      },
    };
  }

  // 2. Check OCR-normalised and confusion-pair near-matches (NEVER ALERT_FOUND!)
  if (nearCandidates.length > 0) {
    nearCandidates.sort((a, b) => {
      // Prefer OCR-normalised, then fewer substitutions, then higher text similarity
      if (a.isDirectionalOcr !== b.isDirectionalOcr) return a.isDirectionalOcr ? -1 : 1;
      if (a.substitutions.length !== b.substitutions.length) {
        return a.substitutions.length - b.substitutions.length;
      }
      return (
        b.productSimilarity +
        b.manufacturerSimilarity -
        (a.productSimilarity + a.manufacturerSimilarity)
      );
    });

    const best = nearCandidates[0]!;
    const subSummary = best.substitutions.map((s) => `${s.from} → ${s.to} at position ${s.position}`).join(', ');
    const tier = best.isDirectionalOcr ? 'ocr-normalised' : 'near-match';
    const metaNote =
      best.productAgreed || best.manufacturerAgreed
        ? ' Product or manufacturer details appear similar, but a character difference remains.'
        : ' Product and manufacturer details could not be confirmed automatically.';

    return {
      status: 'POSSIBLE_MATCH',
      headline: COPY.possibleMatchBanner,
      alert: best.alert,
      candidateAlerts: nearCandidates.map((c) => c.alert),
      datasetSnapshot: dataset.snapshotDate,
      explanation: {
        inputRaw,
        inputNormalised: inputNorm,
        targetBatchRaw: best.alert.batchNo,
        targetBatchNormalised: normaliseBatch(best.alert.batchNo),
        tier,
        substitutions: best.substitutions,
        tiles: best.tiles,
        productSimilarity: best.productSimilarity,
        manufacturerSimilarity: best.manufacturerSimilarity,
        productAgreed: best.productAgreed,
        manufacturerAgreed: best.manufacturerAgreed,
        reason: `${
          tier === 'ocr-normalised' ? 'OCR-normalised confusion match' : 'Confusion-pair near-match'
        } (${subSummary}).${metaNote} Never treated as a confirmed alert — verify with your pharmacist.`,
      },
    };
  }

  // 3. No match found (neutral blue info state — never described as "safe")
  return {
    status: 'NO_MATCH',
    headline: COPY.noMatchExact(dataset.snapshotDate),
    datasetSnapshot: dataset.snapshotDate,
    explanation: {
      inputRaw,
      inputNormalised: inputNorm,
      tier: 'none',
      substitutions: [],
      tiles: inputNorm.split('').map((c, idx) => ({
        position: idx + 1,
        inputChar: c,
        targetChar: '',
        kind: 'exact',
      })),
      productSimilarity: 0,
      manufacturerSimilarity: 0,
      productAgreed: false,
      manufacturerAgreed: false,
      reason: `No exact or confusion-pair match for ${inputNorm} in the loaded dataset (${dataset.snapshotDate}).`,
    },
  };
}

