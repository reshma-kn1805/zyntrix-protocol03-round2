export type AlertType = 'NSQ' | 'SPURIOUS';

export interface AlertRecord {
  id: string;
  type: AlertType;
  batchNo: string;
  product: string;
  manufacturer: string;
  alertMonth: string; // e.g., "Sep 2026"
  publishedDate: string; // ISO date string e.g. "2026-09-18"
  source: string; // "Demo dataset (modelled on CDSCO alerts)"
  note: string;
  isDemo?: boolean;
}

export interface AlertDataset {
  version: string; // e.g. "v1-nov2026"
  label: string; // e.g. "CDSCO Alerts - 25 Nov 2026"
  snapshotDate: string; // e.g. "25 Nov 2026"
  publishedAt: string; // ISO date
  source: string;
  isDemo: boolean;
  alerts: AlertRecord[];
}

export interface DatasetHistoryEntry {
  version: string;
  label: string;
  snapshotDate: string;
  importedAt: string;
  alertCount: number;
  newAlertsAdded: number;
  cabinetItemsFlagged: number;
}

export type MatchTier = 'exact' | 'ocr-normalised' | 'near-match' | 'none';

export type MatchStatus =
  | 'ALERT_FOUND'
  | 'POSSIBLE_MATCH'
  | 'NO_MATCH';

export interface CharSubstitution {
  position: number; // 1-indexed position in normalised batch
  from: string;
  to: string;
  reason: string;
}

export interface CharComparisonTile {
  position: number;
  inputChar: string;
  targetChar: string;
  kind: 'exact' | 'substituted' | 'mismatch';
}

export interface MatchExplanation {
  inputRaw: string;
  inputNormalised: string;
  targetBatchRaw?: string;
  targetBatchNormalised?: string;
  tier: MatchTier;
  substitutions: CharSubstitution[];
  tiles: CharComparisonTile[];
  productSimilarity: number; // 0 to 1
  manufacturerSimilarity: number; // 0 to 1
  productAgreed: boolean;
  manufacturerAgreed: boolean;
  reason: string;
}

export interface MatchResult {
  status: MatchStatus;
  headline: string;
  alert?: AlertRecord;
  candidateAlerts?: AlertRecord[];
  datasetSnapshot: string;
  explanation: MatchExplanation;
}

export interface ScanFields {
  batchNo: string;
  product: string;
  manufacturer: string;
  mfgDate: string;
  expDate: string;
}

export interface FieldConfidence {
  batchNo: number;
  product: number;
  manufacturer: number;
  mfgDate: number;
  expDate: number;
}

export interface CabinetTimelineEvent {
  id: string;
  kind: 'saved' | 'alert_published' | 'flagged_recheck' | 'rechecked_clear' | 'possible_match';
  title: string;
  detail: string;
  date: string; // ISO or readable
}

export interface CabinetItem {
  id: string;
  savedAt: string; // ISO
  lastCheckedAt: string; // ISO
  datasetVersionChecked: string;
  datasetSnapshotChecked: string;
  thumbnailDataUrl?: string;
  sourceMethod: 'camera' | 'upload' | 'manual' | 'demo-strip';
  fields: ScanFields;
  matchResult: MatchResult;
  timeline: CabinetTimelineEvent[];
}

export interface AppNotification {
  id: string;
  kind: 'alert' | 'info' | 'update' | 'expiry';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  route?: string;
}

export interface ChemistInvoiceRow {
  rowNumber: number;
  batchNo: string;
  product: string;
  manufacturer: string;
  qty: number;
  raw: Record<string, string>;
  matchResult: MatchResult;
}

