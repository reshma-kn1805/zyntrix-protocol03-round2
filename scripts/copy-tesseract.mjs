import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'public', 'tesseract');
fs.mkdirSync(outDir, { recursive: true });

// 1. Copy Tesseract.js worker
const workerSrc = path.join(root, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js');
if (fs.existsSync(workerSrc)) {
  fs.copyFileSync(workerSrc, path.join(outDir, 'worker.min.js'));
  console.log('Copied worker.min.js');
} else {
  console.warn('Missing worker.min.js at', workerSrc);
}

// 2. Copy only LSTM Tesseract.js core files (wasm + js) used by Tesseract.js v5
const coreDir = path.join(root, 'node_modules', 'tesseract.js-core');
if (fs.existsSync(coreDir)) {
  const coreFiles = fs.readdirSync(coreDir);
  for (const f of coreFiles) {
    if (f.startsWith('tesseract-core') && f.includes('lstm') && (f.endsWith('.js') || f.endsWith('.wasm'))) {
      fs.copyFileSync(path.join(coreDir, f), path.join(outDir, f));
      console.log('Copied core file:', f);
    }
  }
} else {
  console.warn('Missing tesseract.js-core dir at', coreDir);
}

// 3. Copy eng.traineddata.gz if present in @tesseract.js-data/eng or local cache
const dataCandidates = [
  path.join(root, 'node_modules', '@tesseract.js-data', 'eng', '4.0.0_best_int', 'eng.traineddata.gz'),
  path.join(root, 'node_modules', '@tesseract.js-data', 'eng', '4.0.0', 'eng.traineddata.gz'),
];

let copiedLang = false;
for (const c of dataCandidates) {
  if (fs.existsSync(c)) {
    fs.copyFileSync(c, path.join(outDir, 'eng.traineddata.gz'));
    console.log('Copied eng.traineddata.gz from', c);
    copiedLang = true;
    break;
  }
}

if (!copiedLang && !fs.existsSync(path.join(outDir, 'eng.traineddata.gz'))) {
  console.warn('eng.traineddata.gz not found locally — downloading once to public/tesseract/eng.traineddata.gz');
  const url = 'https://raw.githubusercontent.com/naptha/tessdata/gh-pages/4.0.0_fast/eng.traineddata.gz';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch eng.traineddata.gz: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(outDir, 'eng.traineddata.gz'), buf);
  console.log('Saved eng.traineddata.gz (', (buf.length / 1024 / 1024).toFixed(2), 'MB )');
}

console.log('Done! Self-hosted Tesseract assets ready in public/tesseract');

