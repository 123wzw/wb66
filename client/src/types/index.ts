export interface User {
  id: string;
  username: string;
  email?: string;
  avatar?: string;
  bio?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Layer {
  id: string;
  name: string;
  zIndex: number;
  isVisible: boolean;
  isLocked: boolean;
  opacity: number;
  userId: string;
  user?: {
    id: string;
    username: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface Pixel {
  x: number;
  y: number;
  color: string;
  layerId?: string | null;
  lastModifiedBy?: {
    id: string;
    username: string;
    avatar?: string;
  } | null;
  lastModifiedAt?: string | null;
}

export interface PixelChange {
  id: string;
  x: number;
  y: number;
  color: string;
  layerId?: string | null;
  layer?: {
    id: string;
    name: string;
  } | null;
  userId: number;
  username?: string;
  canvasId: number;
  createdAt: string;
  user?: {
    id: string;
    username: string;
    avatar?: string;
  };
}

export interface Canvas {
  id: string;
  name: string;
  width: number;
  height: number;
  description?: string;
  isActive: boolean;
  layers?: Layer[];
  createdAt: string;
  updatedAt: string;
}

export interface ReferenceArtwork {
  id: string;
  name: string;
  author: string;
  description: string;
  width: number;
  height: number;
  imageHash: string;
  createdAt: string;
}

export interface PlagiarismMatch {
  artworkId: string;
  artworkName: string;
  similarity: number;
  hashDistance: number;
}

export interface PlagiarismCheckResult {
  isWarning: boolean;
  maxSimilarity: number;
  checkedPixels: number;
  matches: PlagiarismMatch[];
}

export interface NftMetadata {
  name: string;
  description: string;
  image: string;
  pixelCount: number;
  uniqueColors: number;
  createdAt: string;
  author: {
    name: string;
    wallet: string;
    bio: string;
  };
  attributes: Array<{
    trait_type: string;
    value: string;
  }>;
}

export interface AuthResult {
  token: string;
  user: User;
}
