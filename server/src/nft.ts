interface NftExportParams {
  canvasName: string;
  authorName: string;
  authorWallet: string;
  description: string;
  pixels: Array<{ x: number; y: number; color: string }>;
  canvasWidth: number;
  canvasHeight: number;
  userId: number;
}

interface NftAttribute {
  trait_type: string;
  value: string;
}

interface NftAuthor {
  name: string;
  wallet: string;
  bio: string;
}

interface NftMetadata {
  name: string;
  description: string;
  image: string;
  author: NftAuthor;
  attributes: NftAttribute[];
  createdAt: string;
  pixelCount: number;
  uniqueColors: number;
}

export const createNftMetadata = (params: NftExportParams): NftMetadata => {
  const { canvasName, authorName, authorWallet, description, pixels, canvasWidth, canvasHeight, userId } = params;

  const uniqueColorsSet = new Set(pixels.map((p) => p.color.toUpperCase()));
  const uniqueColors = Array.from(uniqueColorsSet);

  const colorCounts: Record<string, number> = {};
  for (const p of pixels) {
    const c = p.color.toUpperCase();
    colorCounts[c] = (colorCounts[c] || 0) + 1;
  }

  const sortedColors = Object.entries(colorCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([color]) => color);

  const boundingBox = pixels.reduce(
    (acc, p) => ({
      minX: Math.min(acc.minX, p.x),
      maxX: Math.max(acc.maxX, p.x),
      minY: Math.min(acc.minY, p.y),
      maxY: Math.max(acc.maxY, p.y),
    }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
  );

  const width = boundingBox.maxX - boundingBox.minX + 1;
  const height = boundingBox.maxY - boundingBox.minY + 1;

  const attributes: NftAttribute[] = [
    {
      trait_type: '画布名称',
      value: canvasName,
    },
    {
      trait_type: '画布尺寸',
      value: `${canvasWidth}x${canvasHeight}`,
    },
    {
      trait_type: '作品区域',
      value: `${width}x${height}`,
    },
    {
      trait_type: '像素总数',
      value: String(pixels.length),
    },
    {
      trait_type: '使用颜色数',
      value: String(uniqueColors.length),
    },
    {
      trait_type: '主色调',
      value: sortedColors.join(', '),
    },
    {
      trait_type: '创作位置左上角',
      value: `(${boundingBox.minX}, ${boundingBox.minY})`,
    },
    {
      trait_type: '作者ID',
      value: String(userId),
    },
    {
      trait_type: '数据来源',
      value: 'Pixel Art Platform',
    },
    {
      trait_type: '标准',
      value: 'ERC-721 Metadata',
    },
  ];

  const imageDataUri = generatePlaceholderImage(pixels, width, height, boundingBox);

  const timestamp = new Date().toISOString();
  const safeName = authorName.replace(/[^\w\u4e00-\u9fa5]/g, '_');

  return {
    name: `Pixel Art #${userId}-${Date.now().toString(36)}`,
    description: `${description}\n\n---\n版权信息：本作品由 ${authorName} 在 Pixel Art Platform 上创作，使用 ${uniqueColors.length} 种颜色，共 ${pixels.length} 个像素。作品坐标系范围 (${boundingBox.minX},${boundingBox.minY}) - (${boundingBox.maxX},${boundingBox.maxY})。`,
    image: imageDataUri,
    author: {
      name: authorName,
      wallet: authorWallet || '',
      bio: `Pixel Artist #${userId} - ${safeName}`,
    },
    attributes,
    createdAt: timestamp,
    pixelCount: pixels.length,
    uniqueColors: uniqueColors.length,
  };
};

const generatePlaceholderImage = (
  pixels: Array<{ x: number; y: number; color: string }>,
  width: number,
  height: number,
  bbox: { minX: number; maxX: number; minY: number; maxY: number }
): string => {
  const pixelSize = Math.max(1, Math.floor(200 / Math.max(width, height)));
  const padding = pixelSize;
  const svgWidth = width * pixelSize + padding * 2;
  const svgHeight = height * pixelSize + padding * 2;

  let svgRects = '';
  for (const p of pixels) {
    const localX = p.x - bbox.minX;
    const localY = p.y - bbox.minY;
    svgRects += `<rect x="${padding + localX * pixelSize}" y="${padding + localY * pixelSize}" width="${pixelSize}" height="${pixelSize}" fill="${p.color}" shape-rendering="crispEdges"/>`;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}">
  <rect width="100%" height="100%" fill="#f5f5f5"/>
  <rect x="${padding - 1}" y="${padding - 1}" width="${width * pixelSize + 2}" height="${height * pixelSize + 2}" fill="#ffffff" stroke="#dddddd" stroke-width="1"/>
  ${svgRects}
</svg>`;

  const base64 = Buffer.from(svg, 'utf-8').toString('base64');
  return `data:image/svg+xml;base64,${base64}`;
};

export const pixelsToBase64Image = async (
  pixels: Array<{ x: number; y: number; color: string }>,
  canvasWidth: number,
  canvasHeight: number
): Promise<string> => {
  if (pixels.length === 0) {
    return generatePlaceholderImage([], 1, 1, { minX: 0, maxX: 0, minY: 0, maxY: 0 });
  }

  const bbox = pixels.reduce(
    (acc, p) => ({
      minX: Math.min(acc.minX, p.x),
      maxX: Math.max(acc.maxX, p.x),
      minY: Math.min(acc.minY, p.y),
      maxY: Math.max(acc.maxY, p.y),
    }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
  );

  const width = bbox.maxX - bbox.minX + 1;
  const height = bbox.maxY - bbox.minY + 1;

  return generatePlaceholderImage(pixels, width, height, bbox);
};
