// Reads the words in screenshots, on this device. Pictures are never sent or saved.
import { cleaned } from './clean.js';

const HOME = new URL('../vendor/tesseract/', import.meta.url).href;
const SCALE = 3, MOST = 4600;

function script(src) {
  return new Promise((done, fail) => {
    if (window.Tesseract) { done(); return; }
    const tag = Object.assign(document.createElement('script'), { src, onload: done, onerror: () => fail(new Error('The picture reader could not start.')) });
    document.head.append(tag);
  });
}

export async function prepare(file, plain = false) {
  let image;
  try { image = await createImageBitmap(file); } catch { throw new Error(`${file.name || 'That file'} is not a picture this app can open.`); }
  const { width, height } = image, small = document.createElement('canvas');
  Object.assign(small, { width, height });
  const ink = small.getContext('2d', { willReadFrequently: true });
  if (plain) ink.filter = 'grayscale(1)';
  ink.drawImage(image, 0, 0);
  image.close();
  if (!plain) {
    const all = ink.getImageData(0, 0, width, height), made = cleaned(all.data, width, height);
    if (made.labels < 4) return prepare(file, true);
    all.data.set(made.pixels);
    ink.putImageData(all, 0, 0);
  }
  // Phone screenshots are already sharp, so they need less enlarging than laptop ones.
  const scale = Math.max(1, Math.min(width > height ? SCALE : 1.6, MOST / Math.max(width, height)));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(width * scale), height: Math.round(height * scale) });
  const pen = canvas.getContext('2d');
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(small, 0, 0, canvas.width, canvas.height);
  small.width = small.height = 0;
  return { canvas, scale };
}

export async function readPictures(files, onStep = () => {}) {
  await script(`${HOME}tesseract.min.js`);
  let current = 0;
  const worker = await window.Tesseract.createWorker('eng', 1, {
    workerPath: `${HOME}worker.min.js`, corePath: HOME, langPath: HOME.replace(/\/$/, ''), workerBlobURL: false,
    logger: (m) => { if (m.status === 'recognizing text') onStep(current, m.progress); },
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: '11' });
    const pictures = [];
    for (current = 0; current < files.length; current++) {
      onStep(current, 0);
      const { canvas, scale } = await prepare(files[current]);
      const { data } = await worker.recognize(canvas, {}, { blocks: true });
      pictures.push((data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)))
        .map(({ text, bbox }) => ({ text, x: bbox.x0 / scale, y: bbox.y0 / scale, w: (bbox.x1 - bbox.x0) / scale, h: (bbox.y1 - bbox.y0) / scale })));
      canvas.width = canvas.height = 0;
    }
    return pictures;
  } finally { await worker.terminate(); }
}
