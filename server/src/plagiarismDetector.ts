import prisma from './prisma';
import { generateDHash, hashToSimilarity } from './imageHash';
import { seedArtworks } from './referenceArtworks';

interface PixelData {
  x: number;
  y: number;
  color: string;
}

interface PlagiarismMatch {
  artworkId: number;
  artworkName: string;
  similarity: number;
  hashDistance: number;
}

interface PlagiarismCheckResult {
  isWarning: boolean;
  maxSimilarity: number;
  matches: PlagiarismMatch[];
  checkedPixels: number;
}

export const initReferenceArtworks = async () => {
  const count = await prisma.referenceArtwork.count();
  if (count > 0) return;

  for (const artwork of seedArtworks) {
    const imageHash = generateDHash(artwork.pixels, artwork.width, artwork.height);
    try {
      await prisma.referenceArtwork.create({
        data: {
          name: artwork.name,
          author: artwork.author,
          description: artwork.description,
          width: artwork.width,
          height: artwork.height,
          imageHash,
          pixelData: artwork.pixels as any,
        },
      });
    } catch (e) {
      console.log(`跳过已存在的参考图案: ${artwork.name}`);
    }
  }
  console.log(`已初始化 ${seedArtworks.length} 个经典参考图案`);
};

export const checkPlagiarism = async (
  pixels: PixelData[],
  width: number,
  height: number,
  threshold: number = 0.9
): Promise<PlagiarismCheckResult> => {
  const inputHash = generateDHash(pixels, width, height);
  const artworks = await prisma.referenceArtwork.findMany();

  const matches: PlagiarismMatch[] = [];
  let maxSimilarity = 0;

  for (const artwork of artworks) {
    const similarity = hashToSimilarity(inputHash, artwork.imageHash);
    const distance = Math.round((1 - similarity) * 64);

    if (similarity >= threshold * 0.7) {
      matches.push({
        artworkId: artwork.id,
        artworkName: artwork.name,
        similarity: Math.round(similarity * 10000) / 100,
        hashDistance: distance,
      });
    }

    if (similarity > maxSimilarity) {
      maxSimilarity = similarity;
    }
  }

  matches.sort((a, b) => b.similarity - a.similarity);

  return {
    isWarning: maxSimilarity >= threshold,
    maxSimilarity: Math.round(maxSimilarity * 10000) / 100,
    matches: matches.slice(0, 5),
    checkedPixels: pixels.filter((p) => p.color !== '#FFFFFF').length,
  };
};

export const addReferenceArtwork = async (
  name: string,
  author: string | undefined,
  description: string | undefined,
  width: number,
  height: number,
  pixels: PixelData[]
) => {
  const imageHash = generateDHash(pixels, width, height);
  return prisma.referenceArtwork.create({
    data: {
      name,
      author,
      description,
      width,
      height,
      imageHash,
      pixelData: pixels as any,
    },
  });
};

export default {
  initReferenceArtworks,
  checkPlagiarism,
  addReferenceArtwork,
};
