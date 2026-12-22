export interface PerceptualFingerprint {
  dHash: string;
  aHash: string;
  dHashBits: number[];
  aHashBits: number[];
  width: number;
  height: number;
  mediaKind: 'image' | 'video_frame';
  previewDataUrl: string;
}

export interface ComparisonResult {
  hammingDHash: number;
  hammingAHash: number;
  similarityPercent: number;
  confidenceLabel: 'Strong match' | 'Possible match' | 'No match';
  summary: string;
}

function bitsToHex(bits: number[]): string {
  let hex = '';
  for (let i = 0; i < bits.length; i += 4) {
    const chunk = (bits[i] << 3) | (bits[i + 1] << 2) | (bits[i + 2] << 1) | bits[i + 3];
    hex += chunk.toString(16);
  }
  return hex;
}

export function hexToBits(hex: string): number[] {
  const bits: number[] = [];
  for (const ch of hex) {
    const val = parseInt(ch, 16);
    if (Number.isNaN(val)) continue;
    bits.push((val >> 3) & 1, (val >> 2) & 1, (val >> 1) & 1, val & 1);
  }
  return bits;
}

function computeHashesFromCanvasSource(
  source: CanvasImageSource,
  naturalWidth: number,
  naturalHeight: number,
  mediaKind: 'image' | 'video_frame'
): PerceptualFingerprint {
  // 1) dHash (9x8 grayscale -> 64 adjacent difference bits)
  const dCanvas = document.createElement('canvas');
  dCanvas.width = 9;
  dCanvas.height = 8;
  const dCtx = dCanvas.getContext('2d', { willReadFrequently: true });
  if (!dCtx) throw new Error('Canvas 2D context is unavailable.');
  dCtx.drawImage(source, 0, 0, 9, 8);
  const dPixels = dCtx.getImageData(0, 0, 9, 8).data;

  const dGray: number[] = [];
  for (let i = 0; i < dPixels.length; i += 4) {
    dGray.push(0.299 * dPixels[i] + 0.587 * dPixels[i + 1] + 0.114 * dPixels[i + 2]);
  }
  const dHashBits: number[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const left = dGray[row * 9 + col];
      const right = dGray[row * 9 + col + 1];
      dHashBits.push(left > right ? 1 : 0);
    }
  }

  // 2) aHash (8x8 grayscale -> 64 average-threshold bits)
  const aCanvas = document.createElement('canvas');
  aCanvas.width = 8;
  aCanvas.height = 8;
  const aCtx = aCanvas.getContext('2d', { willReadFrequently: true });
  if (!aCtx) throw new Error('Canvas 2D context is unavailable.');
  aCtx.drawImage(source, 0, 0, 8, 8);
  const aPixels = aCtx.getImageData(0, 0, 8, 8).data;

  const aGray: number[] = [];
  let sum = 0;
  for (let i = 0; i < aPixels.length; i += 4) {
    const lum = 0.299 * aPixels[i] + 0.587 * aPixels[i + 1] + 0.114 * aPixels[i + 2];
    aGray.push(lum);
    sum += lum;
  }
  const avg = sum / aGray.length;
  const aHashBits = aGray.map((val) => (val >= avg ? 1 : 0));

  // Small ephemeral preview (never persisted to localStorage)
  const pCanvas = document.createElement('canvas');
  const maxW = 360;
  const scale = Math.min(1, maxW / Math.max(1, naturalWidth));
  pCanvas.width = Math.max(1, Math.round(naturalWidth * scale));
  pCanvas.height = Math.max(1, Math.round(naturalHeight * scale));
  const pCtx = pCanvas.getContext('2d');
  if (pCtx) {
    pCtx.drawImage(source, 0, 0, pCanvas.width, pCanvas.height);
  }

  return {
    dHash: bitsToHex(dHashBits),
    aHash: bitsToHex(aHashBits),
    dHashBits,
    aHashBits,
    width: naturalWidth,
    height: naturalHeight,
    mediaKind,
    previewDataUrl: pCanvas.toDataURL('image/jpeg', 0.8),
  };
}

export function computeFingerprintFromDataUrl(dataUrl: string): Promise<PerceptualFingerprint> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        resolve(computeHashesFromCanvasSource(img, img.naturalWidth, img.naturalHeight, 'image'));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Could not decode the selected image locally.'));
    img.src = dataUrl;
  });
}

export function computeFingerprintFromFile(file: File): Promise<PerceptualFingerprint> {
  if (file.type.startsWith('video/')) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';

      const cleanup = () => URL.revokeObjectURL(url);

      video.onerror = () => {
        cleanup();
        reject(new Error('Could not decode the selected video file locally. Try a short MP4 or WebM clip.'));
      };

      video.onloadedmetadata = () => {
        const targetTime = Math.min(0.4, Math.max(0, (video.duration || 0) * 0.1));
        video.currentTime = targetTime;
      };

      video.onseeked = () => {
        try {
          const result = computeHashesFromCanvasSource(
            video,
            video.videoWidth || 320,
            video.videoHeight || 180,
            'video_frame'
          );
          cleanup();
          resolve(result);
        } catch (err) {
          cleanup();
          reject(err);
        }
      };

      video.src = url;
    });
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const result = computeHashesFromCanvasSource(img, img.naturalWidth, img.naturalHeight, 'image');
        URL.revokeObjectURL(url);
        resolve(result);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode the selected file. Please choose a valid PNG, JPG, WebP, or short video.'));
    };
    img.src = url;
  });
}

export function hammingDistanceHex(hexA: string, hexB: string): number {
  const a = hexToBits(hexA);
  const b = hexToBits(hexB);
  const len = Math.max(a.length, b.length);
  let dist = 0;
  for (let i = 0; i < len; i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) dist += 1;
  }
  return dist;
}

export function compareFingerprints(
  regDHash: string,
  regAHash: string,
  candDHash: string,
  candAHash: string
): ComparisonResult {
  const hammingDHash = hammingDistanceHex(regDHash, candDHash);
  const hammingAHash = hammingDistanceHex(regAHash, candAHash);
  const combinedDist = hammingDHash * 0.65 + hammingAHash * 0.35;
  const similarityPercent = Math.max(0, Math.min(100, Math.round(((64 - combinedDist) / 64) * 100)));

  let confidenceLabel: ComparisonResult['confidenceLabel'] = 'No match';
  let summary = '';

  if (similarityPercent >= 88) {
    confidenceLabel = 'Strong match';
    summary = `Very low Hamming distance (dHash ${hammingDHash}/64). Both images share nearly identical structural gradients, typical of resized, recompressed, or lightly watermarked copies.`;
  } else if (similarityPercent >= 72) {
    confidenceLabel = 'Possible match';
    summary = `Moderate perceptual similarity (dHash ${hammingDHash}/64). Manual visual confirmation is advised because heavy cropping or lighting changes can shift hashes.`;
  } else {
    confidenceLabel = 'No match';
    summary = `Large perceptual distance (dHash ${hammingDHash}/64). The candidate media appears structurally unrelated to the registered fingerprint.`;
  }

  return {
    hammingDHash,
    hammingAHash,
    similarityPercent,
    confidenceLabel,
    summary,
  };
}

export interface HarmlessSampleSpec {
  key: 'civic_poster_orig' | 'civic_poster_copy' | 'civic_poster_bright' | 'campus_banner_unrelated';
  label: string;
  description: string;
  category: string;
}

export const HARMLESS_MEDIA_SAMPLES: HarmlessSampleSpec[] = [
  {
    key: 'civic_poster_orig',
    label: 'Original Civic Safety Poster',
    description: 'Harmless geometric infographic card (720×480)',
    category: 'Poster graphic',
  },
  {
    key: 'civic_poster_copy',
    label: 'Resized + Watermarked Copy',
    description: 'Same poster scaled down with a corner demo stamp',
    category: 'Modified copy',
  },
  {
    key: 'civic_poster_bright',
    label: 'Brightness-Shifted Copy',
    description: 'Same poster with warmer tone and slight border crop',
    category: 'Modified copy',
  },
  {
    key: 'campus_banner_unrelated',
    label: 'Unrelated Campus Event Card',
    description: 'Completely different colors, composition, and geometry',
    category: 'Unrelated sample',
  },
];

export function renderHarmlessSampleDataUrl(key: HarmlessSampleSpec['key']): string {
  const canvas = document.createElement('canvas');

  if (key === 'campus_banner_unrelated') {
    canvas.width = 720;
    canvas.height = 480;
    const ctx = canvas.getContext('2d')!;
    // Completely distinct high-contrast dark teal diagonal composition
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 720, 480);

    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.moveTo(0, 480);
    ctx.lineTo(380, 0);
    ctx.lineTo(720, 0);
    ctx.lineTo(720, 480);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(170, 145, 76, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 42px sans-serif';
    ctx.fillText('ANNUAL', 340, 220);
    ctx.fillText('ROBOTICS DAY', 340, 272);
    ctx.fillStyle = '#E0F2FE';
    ctx.font = '500 20px sans-serif';
    ctx.fillText('Harmless Unrelated Test Media', 340, 318);
    return canvas.toDataURL('image/png');
  }

  // Base poster family (orig, resized+watermarked, brightness-shifted)
  const w = key === 'civic_poster_copy' ? 540 : 720;
  const h = key === 'civic_poster_copy' ? 360 : 480;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const s = w / 720;
  ctx.save();
  ctx.scale(s, s);

  // Light geometric poster layout
  ctx.fillStyle = key === 'civic_poster_bright' ? '#FFFBEB' : '#F8FAFC';
  ctx.fillRect(0, 0, 720, 480);

  // Top navy band
  ctx.fillStyle = key === 'civic_poster_bright' ? '#1E3A8A' : '#0F172A';
  ctx.fillRect(0, 0, 720, 130);

  // Large geometric blocks on left
  ctx.fillStyle = key === 'civic_poster_bright' ? '#2563EB' : '#1D4ED8';
  ctx.fillRect(48, 170, 220, 240);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(158, 290, 56, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal accent strips on right
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(308, 180, 350, 26);
  ctx.fillStyle = '#64748B';
  ctx.fillRect(308, 228, 300, 18);
  ctx.fillRect(308, 262, 260, 18);
  ctx.fillRect(308, 296, 320, 18);

  // Bottom bar
  ctx.fillStyle = '#D97706';
  ctx.fillRect(308, 358, 350, 46);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 32px sans-serif';
  ctx.fillText('CYBER HYGIENE WEEK', 48, 76);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('HARMLESS DEMO POSTER', 330, 388);

  if (key === 'civic_poster_copy') {
    // Subtle corner watermark simulating re-upload stamp
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(508, 418, 192, 44);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 14px sans-serif';
    ctx.fillText('RE-UPLOAD COPY', 536, 445);
  }

  if (key === 'civic_poster_bright') {
    // Slight subtle brightness wash
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, 0, 720, 480);
  }

  ctx.restore();
  return canvas.toDataURL('image/png');
}
