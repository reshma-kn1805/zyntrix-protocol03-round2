import { APP_CONFIG } from '../config/app';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/bmp'];

export interface PreprocessedImage {
  dataUrl: string;
  thumbnailDataUrl: string;
  width: number;
  height: number;
}

export function validateImageFile(file: File): string | null {
  if (!file) return 'No file selected.';
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Unsupported file type. Please upload a PNG, JPG, WEBP, or BMP image.';
  }
  if (file.size === 0) {
    return 'The selected image file is empty.';
  }
  if (file.size > APP_CONFIG.maxImageBytes) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    return `Image is too large (${mb} MB). Please choose an image under 12 MB.`;
  }
  return null;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode this image file. It may be corrupted.'));
    img.src = src;
  });
}

/**
 * Resize image, convert to grayscale, and apply gentle contrast boost for OCR accuracy.
 * Also returns a compact thumbnail dataUrl for saving in the Medicine Cabinet.
 */
export async function preprocessImageForOcr(source: File | Blob | string): Promise<PreprocessedImage> {
  let srcUrl = '';
  let revoke = false;

  if (typeof source === 'string') {
    srcUrl = source;
  } else {
    srcUrl = URL.createObjectURL(source);
    revoke = true;
  }

  try {
    const img = await loadImageElement(srcUrl);
    if (img.naturalWidth < 30 || img.naturalHeight < 30) {
      throw new Error('Image resolution is too small for OCR. Try a clearer photo.');
    }

    const maxDim = APP_CONFIG.maxImageDimension;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable on this browser.');

    ctx.drawImage(img, 0, 0, width, height);

    // Grayscale + contrast enhancement (1.35x around midpoint)
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    const contrast = 1.32;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      const boosted = Math.max(0, Math.min(255, Math.round((gray - 128) * contrast + 128)));
      data[i] = boosted;
      data[i + 1] = boosted;
      data[i + 2] = boosted;
    }
    ctx.putImageData(imageData, 0, 0);

    // Thumbnail (color, compact)
    const thumbMax = 240;
    const tScale = Math.min(1, thumbMax / Math.max(img.naturalWidth, img.naturalHeight));
    const tCanvas = document.createElement('canvas');
    tCanvas.width = Math.max(1, Math.round(img.naturalWidth * tScale));
    tCanvas.height = Math.max(1, Math.round(img.naturalHeight * tScale));
    const tCtx = tCanvas.getContext('2d');
    if (tCtx) {
      tCtx.drawImage(img, 0, 0, tCanvas.width, tCanvas.height);
    }

    return {
      dataUrl: canvas.toDataURL('image/png'),
      thumbnailDataUrl: tCanvas.toDataURL('image/jpeg', 0.72),
      width,
      height,
    };
  } finally {
    if (revoke) URL.revokeObjectURL(srcUrl);
  }
}

