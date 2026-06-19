interface PixelData {
  x: number;
  y: number;
  color: string;
}

const HASH_WIDTH = 9;
const HASH_HEIGHT = 8;

const hexToGrayscale = (hex: string): number => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return 255;
  const r = parseInt(result[1], 16);
  const g = parseInt(result[2], 16);
  const b = parseInt(result[3], 16);
  return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
};

const resizePixels = (
  pixels: PixelData[],
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number
): number[][] => {
  const pixelMap = new Map<string, number>();
  for (const p of pixels) {
    pixelMap.set(`${p.x},${p.y}`, hexToGrayscale(p.color));
  }

  const grayscale: number[][] = [];
  for (let y = 0; y < srcHeight; y++) {
    grayscale[y] = [];
    for (let x = 0; x < srcWidth; x++) {
      grayscale[y][x] = pixelMap.get(`${x},${y}`) || 255;
    }
  }

  const xScale = srcWidth / dstWidth;
  const yScale = srcHeight / dstHeight;
  const resized: number[][] = [];

  for (let dy = 0; dy < dstHeight; dy++) {
    resized[dy] = [];
    for (let dx = 0; dx < dstWidth; dx++) {
      const sx = Math.floor(dx * xScale);
      const sy = Math.floor(dy * yScale);
      resized[dy][dx] = grayscale[sy][sx];
    }
  }

  return resized;
};

export const generateDHash = (
  pixels: PixelData[],
  width: number,
  height: number
): string => {
  const resized = resizePixels(pixels, width, height, HASH_WIDTH, HASH_HEIGHT);
  const bits: number[] = [];

  for (let y = 0; y < HASH_HEIGHT; y++) {
    for (let x = 0; x < HASH_WIDTH - 1; x++) {
      bits.push(resized[y][x] > resized[y][x + 1] ? 1 : 0);
    }
  }

  let hash = '';
  for (let i = 0; i < bits.length; i += 4) {
    const nibble = bits[i] * 8 + bits[i + 1] * 4 + bits[i + 2] * 2 + bits[i + 3];
    hash += nibble.toString(16);
  }

  return hash;
};

export const hammingDistance = (hash1: string, hash2: string): number => {
  let distance = 0;
  for (let i = 0; i < Math.min(hash1.length, hash2.length); i++) {
    const n1 = parseInt(hash1[i], 16);
    const n2 = parseInt(hash2[i], 16);
    let xor = n1 ^ n2;
    while (xor > 0) {
      distance += xor & 1;
      xor >>= 1;
    }
  }
  distance += Math.abs(hash1.length - hash2.length) * 4;
  return distance;
};

export const hashToSimilarity = (hash1: string, hash2: string): number => {
  const totalBits = Math.max(hash1.length, hash2.length) * 4;
  const distance = hammingDistance(hash1, hash2);
  return Math.max(0, 1 - distance / totalBits);
};

export default {
  generateDHash,
  hammingDistance,
  hashToSimilarity,
};
