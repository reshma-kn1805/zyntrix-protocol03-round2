import { APP_CONFIG } from '../config/app';
import { preprocessImageForOcr } from './imagePreprocess';
import { parseMedicineLabelText, ParsedLabelResult } from './labelParser';

export interface OcrProgressUpdate {
  stage: string;
  progress: number; // 0..100
}

export interface OcrRunResult extends ParsedLabelResult {
  thumbnailDataUrl: string;
  preprocessedDataUrl: string;
  overallConfidence: number;
}

/**
 * Run self-hosted Tesseract.js OCR completely offline (worker, core, and eng.traineddata
 * served from /tesseract under public/). Falls back cleanly with a descriptive error.
 */
export async function runOfflineOcr(
  source: File | Blob | string,
  onProgress?: (update: OcrProgressUpdate) => void
): Promise<OcrRunResult> {
  onProgress?.({ stage: 'Preparing image (grayscale & contrast boost)…', progress: 10 });
  const preprocessed = await preprocessImageForOcr(source);

  onProgress?.({ stage: 'Loading local OCR engine…', progress: 22 });

  const { createWorker } = await import('tesseract.js');
  const baseUrl = new URL('.', window.location.href).href.replace(/\/$/, '');

  const worker = await createWorker(APP_CONFIG.tesseract.lang, 1, {
    workerPath: `${baseUrl}/tesseract/worker.min.js`,
    corePath: `${baseUrl}/tesseract`,
    langPath: `${baseUrl}/tesseract`,
    gzip: true,
    workerBlobURL: false,
    logger: (msg: { status?: string; progress?: number }) => {
      const p = typeof msg.progress === 'number' ? msg.progress : 0;
      if (msg.status === 'recognizing text') {
        onProgress?.({
          stage: 'Reading batch number & dates…',
          progress: Math.min(95, Math.round(45 + p * 50)),
        });
      } else if (msg.status) {
        onProgress?.({
          stage: `OCR: ${msg.status}…`,
          progress: Math.min(45, Math.round(22 + p * 23)),
        });
      }
    },
  });

  try {
    const result = await worker.recognize(preprocessed.dataUrl);
    const rawText = result.data.text || '';
    const overallConfidence = Math.round(result.data.confidence || 0);

    onProgress?.({ stage: 'Parsing label fields…', progress: 98 });
    const parsed = parseMedicineLabelText(rawText, overallConfidence);

    onProgress?.({ stage: 'Complete', progress: 100 });
    return {
      ...parsed,
      thumbnailDataUrl: preprocessed.thumbnailDataUrl,
      preprocessedDataUrl: preprocessed.dataUrl,
      overallConfidence,
    };
  } finally {
    await worker.terminate();
  }
}

