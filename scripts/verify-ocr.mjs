import path from 'node:path';
import fs from 'node:fs';
import { createWorker } from 'tesseract.js';

const root = process.cwd();
const tessDir = path.join(root, 'public', 'tesseract');
const strips = [
  { file: 'pcm24117.png', expectBatch: 'PCM24117' },
  { file: 'amx25009.png', expectBatch: 'AMX25009' },
  { file: 'met24088.png', expectBatch: 'MET24088' },
];

const worker = await createWorker('eng', 1, {
  langPath: tessDir,
  cacheMethod: 'none',
  gzip: true,
});

try {
  for (const s of strips) {
    const imgPath = path.join(root, 'public', 'demo-strips', s.file);
    const buf = fs.readFileSync(imgPath);
    const res = await worker.recognize(buf);
    const text = res.data.text || '';
    const conf = Math.round(res.data.confidence || 0);
    const found = text.toUpperCase().includes(s.expectBatch);
    console.log(`\n=== ${s.file} (conf: ${conf}%, found ${s.expectBatch}: ${found}) ===`);
    console.log(text.trim());
    if (!found) {
      process.exitCode = 1;
    }
  }
} finally {
  await worker.terminate();
}

