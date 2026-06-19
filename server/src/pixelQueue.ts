import prisma from './prisma';
import { PixelUpdatedPayload } from './types';

interface QueuedPixelOp {
  x: number;
  y: number;
  canvasId: number;
  color: string;
  userId: number;
  username: string;
  layerId: number | null;
  resolve: (value: any) => void;
  reject: (reason?: any) => void;
}

class PixelOperationQueue {
  private queues: Map<string, QueuedPixelOp[]> = new Map();
  private processing: Set<string> = new Set();

  private getKey(canvasId: number, x: number, y: number): string {
    return `${canvasId}:${x},${y}`;
  }

  async enqueue(
    op: Omit<QueuedPixelOp, 'resolve' | 'reject'>
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const key = this.getKey(op.canvasId, op.x, op.y);
      const queue = this.queues.get(key) || [];
      queue.push({ ...op, resolve, reject });
      this.queues.set(key, queue);

      if (!this.processing.has(key)) {
        this.processQueue(key);
      }
    });
  }

  private async processQueue(key: string): Promise<void> {
    this.processing.add(key);

    while (true) {
      const queue = this.queues.get(key);
      if (!queue || queue.length === 0) {
        this.queues.delete(key);
        this.processing.delete(key);
        return;
      }

      const op = queue.shift()!;

      try {
        const result = await this.executePixelOp(op);
        op.resolve(result);
      } catch (err) {
        op.reject(err);
      }
    }
  }

  private async executePixelOp(op: QueuedPixelOp): Promise<any> {
    const now = new Date();

    const pixelChange = await prisma.pixelChange.create({
      data: {
        x: op.x,
        y: op.y,
        color: op.color.toUpperCase(),
        userId: op.userId,
        canvasId: op.canvasId,
        layerId: op.layerId,
        createdAt: now,
      },
      include: { user: true },
    });

    return pixelChange;
  }

  getQueueSize(canvasId: number, x: number, y: number): number {
    const key = this.getKey(canvasId, x, y);
    return this.queues.get(key)?.length || 0;
  }

  getTotalQueuedCount(): number {
    let count = 0;
    for (const queue of this.queues.values()) {
      count += queue.length;
    }
    return count;
  }
}

export const pixelQueue = new PixelOperationQueue();

export default pixelQueue;
