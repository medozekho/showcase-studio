// Runs entirely in the browser — no Python backend needed. Uses the video
// element + canvas to grab frames, and tesseract.js (WebAssembly OCR) to
// read hero/skin names off each tile, same logic as the Python prototype
// (skin_pipeline.py) but ported to JS so it can run on Vercel with no
// extra server.
//
// KNOWN LIMITATION (same one found testing the Python version): tile
// positions are estimated as FRACTIONS of the frame, calibrated against
// the Shop -> Skins -> "Owned" screen layout. If MLBB's layout differs
// slightly by device, or the recording scrolls very fast, some tiles will
// be mis-cropped. Tier-badge detection isn't implemented yet either —
// everything currently lands in a single "Normal" tier, same gap flagged
// in skin_pipeline.py's NOTES section.

import { createWorker } from 'tesseract.js';
import { api } from './supabaseClient';

const N_COLS = 5;
// Fractions of the frame (0-1), calibrated the same way as the Python
// version's ROW_STARTS_DISPLAYED/DISPLAYED_REF_WIDTH.
const ROW_START_FRACTIONS = [0.083, 0.204, 0.331]; // top of each row band
const ROW_HEIGHT_FRACTION = 0.12;
const GRID_X_START_FRACTION = 0.225;
const GRID_X_END_FRACTION = 0.88;

const BAD_WORDS = new Set([
  'the', 'is', 'being', 'used', 'due', 'to', 'privacy', 'and', 'security',
  'restrictions', 'sound', 'from', 'cannot', 'be', 'recorded', 'when',
  'using', 'record', 'screen', 'got', 'it', 'tips', 'owned', 'off',
]);

function looksLikeName(text) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 1 || words.length > 4) return false;
  if (text.length > 30) return false;
  const alphaCount = (text.match(/[a-zA-Z\s]/g) || []).length;
  if (alphaCount / Math.max(text.length, 1) < 0.85) return false;
  if (words.some((w) => BAD_WORDS.has(w.toLowerCase()))) return false;
  return true;
}

function sharpnessScore(canvas) {
  // Simple variance-of-pixel-intensity proxy for "how sharp is this crop" —
  // not as accurate as the Python version's Laplacian variance, but cheap
  // and good enough to pick the better of two duplicate crops.
  const ctx = canvas.getContext('2d');
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let sum = 0, sumSq = 0, n = 0;
  for (let i = 0; i < data.length; i += 4 * 7) { // sample every 7th pixel for speed
    const gray = (data[i] + data[i + 1] + data[i + 2]) / 3;
    sum += gray;
    sumSq += gray * gray;
    n++;
  }
  const mean = sum / n;
  return sumSq / n - mean * mean; // variance
}

async function grabFrames(videoFile, intervalSeconds = 1.5) {
  const video = document.createElement('video');
  video.src = URL.createObjectURL(videoFile);
  video.muted = true;
  await new Promise((resolve, reject) => {
    video.onloadedmetadata = resolve;
    video.onerror = reject;
  });

  const duration = video.duration;
  const frames = [];
  let t = 0;
  while (t < duration) {
    await new Promise((resolve) => {
      video.currentTime = t;
      video.onseeked = resolve;
    });
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    frames.push(canvas);
    t += intervalSeconds;
  }
  URL.revokeObjectURL(video.src);
  return frames;
}

function sliceTiles(frameCanvas) {
  const w = frameCanvas.width, h = frameCanvas.height;
  const tiles = [];
  const colWidth = (w * GRID_X_END_FRACTION - w * GRID_X_START_FRACTION) / N_COLS;

  for (const rowStart of ROW_START_FRACTIONS) {
    const y1 = h * rowStart;
    const y2 = h * (rowStart + ROW_HEIGHT_FRACTION);
    if (y2 > h) continue;
    const nameY2 = h * (rowStart + ROW_HEIGHT_FRACTION * 0.35);

    for (let c = 0; c < N_COLS; c++) {
      const x1 = w * GRID_X_START_FRACTION + c * colWidth;
      const x2 = x1 + colWidth;

      const artCanvas = document.createElement('canvas');
      artCanvas.width = x2 - x1;
      artCanvas.height = y2 - y1;
      artCanvas.getContext('2d').drawImage(frameCanvas, x1, y1, x2 - x1, y2 - y1, 0, 0, x2 - x1, y2 - y1);

      const nameCanvas = document.createElement('canvas');
      nameCanvas.width = x2 - x1;
      nameCanvas.height = nameY2 - y1;
      nameCanvas.getContext('2d').drawImage(frameCanvas, x1, y1, x2 - x1, nameY2 - y1, 0, 0, x2 - x1, nameY2 - y1);

      tiles.push({ artCanvas, nameCanvas });
    }
  }
  return tiles;
}

/**
 * Full pipeline: video File -> uploaded, deduped, tier-grouped skin list.
 * onProgress(fraction, message) is called periodically for a progress bar.
 */
export async function processSkinRecording(videoFile, userId, onProgress) {
  onProgress?.(0.05, 'Reading video...');
  const frames = await grabFrames(videoFile);

  onProgress?.(0.15, 'Starting text recognition...');
  const worker = await createWorker('eng');

  const bestByKey = new Map(); // "hero|skin" -> { hero, skin, artCanvas, sharpness }

  let processed = 0;
  const totalTiles = frames.length * 3 * N_COLS; // rough estimate for progress

  for (const frame of frames) {
    const tiles = sliceTiles(frame);
    for (const { artCanvas, nameCanvas } of tiles) {
      processed++;
      if (processed % 4 === 0) {
        onProgress?.(0.15 + 0.75 * (processed / totalTiles), 'Reading skin names...');
      }

      const dataUrl = nameCanvas.toDataURL('image/png');
      let text = '';
      try {
        const result = await worker.recognize(dataUrl);
        text = result.data.text || '';
      } catch {
        continue;
      }

      const lines = text
        .split('\n')
        .map((l) => l.replace(/[^A-Za-z0-9'\- ]+/g, '').trim())
        .filter((l) => l && looksLikeName(l));

      if (lines.length === 0) continue;
      const hero = lines[0];
      const skin = lines[1] || '';
      const key = `${hero.toLowerCase()}|${skin.toLowerCase()}`;

      const sharp = sharpnessScore(artCanvas);
      const existing = bestByKey.get(key);
      if (!existing || sharp > existing.sharpness) {
        bestByKey.set(key, { hero, skin, artCanvas, sharpness: sharp });
      }
    }
  }

  await worker.terminate();

  onProgress?.(0.92, 'Uploading skin images...');
  const skins = [];
  for (const { hero, skin, artCanvas } of bestByKey.values()) {
    const blob = await new Promise((resolve) => artCanvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], `${hero}-${skin || 'skin'}.png`, { type: 'image/png' });
    try {
      const url = await api.uploadImage(userId, file);
      skins.push({ hero, skin, imageUrl: url });
    } catch {
      // skip ones that fail to upload rather than failing the whole batch
    }
  }

  onProgress?.(1, 'Done');

  // Tier badge detection isn't implemented yet (see note at top of file) —
  // everything goes into a single "Normal" tier for now, same honest
  // fallback as the Python version.
  return [{ id: 'Normal', name: 'Normal', skins }];
}
