export interface AuthPayload {
  userId: number;
  username: string;
}

export interface Context {
  prisma: any;
  pubsub: any;
  currentUser: AuthPayload | null;
}

export interface PixelUpdatedPayload {
  id: number;
  x: number;
  y: number;
  color: string;
  userId: number;
  username: string;
  canvasId: number;
  layerId: number | null;
  createdAt: string;
}

export interface LayerUpdatedPayload {
  id: number;
  canvasId: number;
  name: string;
  zIndex: number;
  isVisible: boolean;
  isLocked: boolean;
  opacity: number;
  userId: number;
  createdAt: string;
  updatedAt: string;
}
