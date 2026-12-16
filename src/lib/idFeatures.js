// ID commonality baseline (Charles, 15 Dec 2026).
//
// Privacy-safe, human-review only. We extract image features in the browser
// (never an ID number, never OCR text) and compare a new submission against
// ZaNiheza's own prior ID feature records: exact file-hash duplicates,
// near-duplicate perceptual hashes, and distance from the approved-ID
// baseline (aspect, layout grid, color histogram).
//
// This never proves an ID is genuine or fake and never auto-rejects. It only
// produces explainable flags so a person reviews the right submissions first.
// Alignment is approximate: without card-corner detection the layout grid is
// the whole photo downscaled, so angle/crop/background move the numbers.
// Next phase: OCR/MRZ/barcode reading and face match against the live selfie.

const GRID_W = 16;
const GRID_H = 10;

const round = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

function canvasOf(img, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h).data;
}

const grayAt = (data, i) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

function dHash(img) {
  const data = canvasOf(img, 9, 8);
  let bits = '';
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      bits += grayAt(data, (y * 9 + x) * 4) > grayAt(data, (y * 9 + x + 1) * 4) ? '1' : '0';
    }
  }
  let hex = '';
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

export async function extractIdFeatures(file) {
  const base = { v: 1, file_type: file?.type || null, file_size: file?.size || null };
  if (!file || !/^image\//.test(file.type || '')) {
    // PDFs are not feature-extracted in this phase; hash duplicate check still applies.
    return { ...base, kind: 'pdf-or-other', extracted: false };
  }
  try {
    const img = await loadImage(file);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const data = canvasOf(img, GRID_W, GRID_H);
    const grid = [];
    const hist = new Array(64).fill(0);
    const palette = new Map();
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      const g = grayAt(data, i);
      grid.push(Math.round(g));
      sum += g;
      const bin = ((data[i] >> 6) << 4) | ((data[i + 1] >> 6) << 2) | (data[i + 2] >> 6);
      hist[bin] += 1;
      const key = [data[i] >> 5, data[i + 1] >> 5, data[i + 2] >> 5].join('-');
      palette.set(key, (palette.get(key) || 0) + 1);
    }
    const n = grid.length;
    const brightness = sum / n;
    const contrast = Math.sqrt(grid.reduce((s, g) => s + (g - brightness) ** 2, 0) / n);
    let edges = 0;
    for (let y = 0; y < GRID_H; y += 1) {
      for (let x = 0; x < GRID_W; x += 1) {
        const g = grid[y * GRID_W + x];
        if (x + 1 < GRID_W && Math.abs(g - grid[y * GRID_W + x + 1]) > 28) edges += 1;
        if (y + 1 < GRID_H && Math.abs(g - grid[(y + 1) * GRID_W + x]) > 28) edges += 1;
      }
    }
    return {
      ...base,
      kind: 'image',
      extracted: true,
      width,
      height,
      aspect: round(width / Math.max(1, height)),
      megapixels: round((width * height) / 1e6, 2),
      brightness: round(brightness, 1),
      contrast: round(contrast, 1),
      edge_density: round(edges / (GRID_W * GRID_H)),
      dhash: dHash(img),
      layout_grid: grid,
      color_hist: hist.map((c) => round(c / n)),
      palette: [...palette.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k),
    };
  } catch {
    return { ...base, kind: 'image', extracted: false };
  }
}

// Self-contained signals that need no baseline: expected card-like layout.
export function selfFlags(features, side) {
  const f = features?.[side];
  if (!f) return [];
  if (!f.extracted) return [`${side}: no image features (PDF or unreadable image), manual check only`];
  const out = [];
  if (f.aspect < 1.15 || f.aspect > 2.1) out.push(`${side}: unusual aspect ratio ${f.aspect} for an ID card photo`);
  if (f.megapixels < 0.25) out.push(`${side}: very low resolution (${f.megapixels} MP), text may be unreadable`);
  if (f.brightness < 45) out.push(`${side}: very dark image`);
  if (f.brightness > 235) out.push(`${side}: washed-out image`);
  if (f.contrast < 18) out.push(`${side}: very low contrast, layout signals missing`);
  if (f.edge_density < 0.04) out.push(`${side}: little layout detail detected`);
  return out;
}

const hammingHex = (a, b) => {
  if (!a || !b || a.length !== b.length) return null;
  let d = 0;
  for (let i = 0; i < a.length; i += 1) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) { d += x & 1; x >>= 1; }
  }
  return d;
};

const gridDistance = (a, b) => {
  if (!a?.length || !b?.length || a.length !== b.length) return null;
  return a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length / 255;
};

const histDistance = (a, b) => {
  if (!a?.length || !b?.length) return null;
  return 1 - a.reduce((s, v, i) => s + Math.min(v, b[i] || 0), 0);
};

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};

// Compare one submission against prior records. `records` are other hosts with
// id_features; approved ones form the baseline, rejected/test are excluded
// from the baseline but still checked for exact/near duplicates.
export function compareIdFeatures(features, records = []) {
  const flags = [...selfFlags(features, 'front'), ...selfFlags(features, 'back')];
  let score = Math.min(30, flags.length * 10);
  const sides = ['front', 'back'].filter((s) => features?.[s]?.extracted);
  const baseline = records.filter((r) => r.id_status === 'approved' && r.id_features);
  const confidence = baseline.length >= 10 ? 'medium' : 'low';

  for (const side of sides) {
    const mine = features[side];
    for (const r of records) {
      for (const otherSide of ['front', 'back']) {
        const theirs = r.id_features?.[otherSide];
        if (!theirs?.extracted) continue;
        const d = hammingHex(mine.dhash, theirs.dhash);
        if (d !== null && d <= 6) {
          flags.push(`${side}: near-duplicate image of ${r.name || 'another host'} (${otherSide}, perceptual distance ${d}/64)`);
          score = Math.max(score, 85);
        }
      }
    }
    const baseSide = baseline.map((r) => r.id_features?.[side]).filter((f) => f?.extracted);
    if (baseSide.length >= 2) {
      const aspectMed = median(baseSide.map((f) => f.aspect));
      if (aspectMed && Math.abs(mine.aspect - aspectMed) > 0.45) {
        flags.push(`${side}: aspect ${mine.aspect} differs from approved-ID baseline ${aspectMed}`);
        score = Math.max(score, 45);
      }
      const layoutMed = median(baseSide.map((f) => gridDistance(mine.layout_grid, f.layout_grid)).filter((x) => x !== null));
      if (layoutMed !== null && layoutMed > 0.34) {
        flags.push(`${side}: layout differs from approved-ID baseline (distance ${round(layoutMed, 2)})`);
        score = Math.max(score, 50);
      }
      const colorMed = median(baseSide.map((f) => histDistance(mine.color_hist, f.color_hist)).filter((x) => x !== null));
      if (colorMed !== null && colorMed > 0.72) {
        flags.push(`${side}: colors differ from approved-ID baseline (distance ${round(colorMed, 2)})`);
        score = Math.max(score, 40);
      }
    }
  }

  return {
    score: Math.min(100, score),
    confidence,
    baseline_size: baseline.length,
    flags: [...new Set(flags)],
    note: baseline.length < 10
      ? `Low confidence: baseline has ${baseline.length} approved ID${baseline.length === 1 ? '' : 's'} so far. Flags are review prompts only, not a genuine/fake decision.`
      : 'Flags are review prompts only, not a genuine/fake decision.',
  };
}
