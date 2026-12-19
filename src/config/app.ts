export const APP_CONFIG = {
  brandName: 'BatchGuard',
  tagline: 'Scan. Verify. Stay Informed.',
  builtBy: 'Built by Zyntrix',
  repoUrl: 'https://github.com/reshma-kn1805/zyntrix-protocol03-round2',
  // Configurable remote update endpoint (gracefully falls back when offline or unavailable)
  defaultUpdateUrl: '',
  maxImageBytes: 12 * 1024 * 1024, // 12 MB
  maxImageDimension: 1800,
  ocrLowConfidenceThreshold: 62,
  expiringSoonDays: 90,
  sampleCsvPath: './sample-invoice.csv',
  v1DatasetPath: './datasets/alerts-v1-nov2026.json',
  v2DatasetPath: './datasets/alerts-v2-dec2026.json',
  tesseract: {
    workerPath: './tesseract/worker.min.js',
    corePath: './tesseract/tesseract-core-simd-lstm.wasm.js',
    langPath: './tesseract',
    lang: 'eng',
  },
} as const;

export const DEMO_STRIPS = [
  {
    id: 'strip-pcm24117',
    batchNo: 'PCM24117',
    label: 'Paracetamol 500 mg (PCM24117)',
    scenarioHint: 'Scenario 1: Flagged in Sep 2026 NSQ list',
    imagePath: './demo-strips/pcm24117.png',
    product: 'Paracetamol Tablets IP 500 mg',
    manufacturer: 'Apexa Healthcare Pvt. Ltd.',
    mfgDate: '04/2024',
    expDate: '03/2027',
  },
  {
    id: 'strip-amx25009',
    batchNo: 'AMX25009',
    label: 'Amoxicillin 500 mg (AMX25009)',
    scenarioHint: 'Scenario 2: No matching alert in dataset',
    imagePath: './demo-strips/amx25009.png',
    product: 'Amoxicillin Capsules IP 500 mg',
    manufacturer: 'Vervain BioLabs Ltd.',
    mfgDate: '01/2025',
    expDate: '12/2027',
  },
  {
    id: 'strip-met24088',
    batchNo: 'MET24088',
    label: 'Metformin 500 mg (MET24088)',
    scenarioHint: 'Scenario 3: Added in Dec 2026 NSQ update',
    imagePath: './demo-strips/met24088.png',
    product: 'Metformin Hydrochloride Tablets IP 500 mg',
    manufacturer: 'Novacure Formulations Pvt. Ltd.',
    mfgDate: '08/2024',
    expDate: '07/2027',
  },
] as const;

