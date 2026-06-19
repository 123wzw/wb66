import { GraphQLError } from 'graphql';
import { Context, PixelUpdatedPayload } from './types';
import { hashPassword, comparePassword, generateToken } from './auth';
import { createNftMetadata, pixelsToBase64Image } from './nft';
import { pixelQueue } from './pixelQueue';
import { checkPlagiarism, addReferenceArtwork } from './plagiarismDetector';

const GRID_SIZE = 128;
const PIXEL_UPDATED = 'PIXEL_UPDATED';
const LAYER_UPDATED = 'LAYER_UPDATED';
const LAYER_DELETED = 'LAYER_DELETED';
const USER_JOINED = 'USER_JOINED';
const USER_LEFT = 'USER_LEFT';

const onlineUsers = new Map<number, { user: any; wsCount: number }>();

const ensureAuthenticated = (ctx: Context) => {
  if (!ctx.currentUser) {
    throw new GraphQLError('未授权，请先登录', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
  return ctx.currentUser;
};

const isValidColor = (color: string): boolean => {
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color);
};

const validateCoords = (x: number, y: number, width: number, height: number) => {
  if (x < 0 || x >= width || y < 0 || y >= height) {
    throw new GraphQLError(`坐标越界: (${x}, ${y}) 超出画布范围 ${width}x${height}`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }
};

export const resolvers = {
  Query: {
    me: async (_: any, __: any, ctx: Context) => {
      if (!ctx.currentUser) return null;
      return ctx.prisma.user.findUnique({
        where: { id: ctx.currentUser.userId },
      });
    },

    getUser: async (_: any, { id }: { id: string }, ctx: Context) => {
      const user = await ctx.prisma.user.findUnique({ where: { id: parseInt(id) } });
      if (!user) {
        throw new GraphQLError('用户不存在', { extensions: { code: 'NOT_FOUND' } });
      }
      return user;
    },

    getAllUsers: async (_: any, __: any, ctx: Context) => {
      return ctx.prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
    },

    getCanvas: async (_: any, { id }: { id: string }, ctx: Context) => {
      const canvas = await ctx.prisma.canvas.findUnique({ where: { id: parseInt(id) } });
      if (!canvas) {
        throw new GraphQLError('画布不存在', { extensions: { code: 'NOT_FOUND' } });
      }
      return canvas;
    },

    getActiveCanvas: async (_: any, __: any, ctx: Context) => {
      let canvas = await ctx.prisma.canvas.findFirst({ where: { isActive: true } });
      if (!canvas) {
        canvas = await ctx.prisma.canvas.create({
          data: {
            name: '主画布',
            width: GRID_SIZE,
            height: GRID_SIZE,
            description: '像素画主画布 - 128x128',
            isActive: true,
          },
        });
      }
      return canvas;
    },

    getAllCanvases: async (_: any, __: any, ctx: Context) => {
      return ctx.prisma.canvas.findMany({ orderBy: { createdAt: 'desc' } });
    },

    getPixel: async (_: any, { x, y, canvasId }: { x: number; y: number; canvasId: string }, ctx: Context) => {
      const canvas = await ctx.prisma.canvas.findUnique({ where: { id: parseInt(canvasId) } });
      if (!canvas) {
        throw new GraphQLError('画布不存在', { extensions: { code: 'NOT_FOUND' } });
      }
      validateCoords(x, y, canvas.width, canvas.height);

      const lastChange = await ctx.prisma.pixelChange.findFirst({
        where: { canvasId: parseInt(canvasId), x, y },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: { user: true },
      });

      return {
        x,
        y,
        color: lastChange?.color || '#FFFFFF',
        lastModifiedBy: lastChange?.user || null,
        lastModifiedAt: lastChange?.createdAt?.toISOString() || null,
      };
    },

    getAllPixels: async (_: any, { canvasId, layerIds }: { canvasId: string; layerIds?: string[] }, ctx: Context) => {
      const canvas = await ctx.prisma.canvas.findUnique({ where: { id: parseInt(canvasId) } });
      if (!canvas) {
        throw new GraphQLError('画布不存在', { extensions: { code: 'NOT_FOUND' } });
      }

      const canvasIdNum = parseInt(canvasId);
      let layerFilter = '';
      let layerIdsNum: number[] | null = null;

      if (layerIds && layerIds.length > 0) {
        layerIdsNum = layerIds.map((id) => parseInt(id));
        layerFilter = `AND pc.layerId IN (${layerIdsNum.join(',')})`;
      }

      const latestChanges = await ctx.prisma.$queryRawUnsafe(`
        SELECT pc.*, u.username, u.avatar
        FROM PixelChange pc
        INNER JOIN (
          SELECT x, y, MAX(id) as max_id
          FROM PixelChange
          WHERE canvasId = ${canvasIdNum} ${layerFilter}
          GROUP BY x, y
        ) latest ON pc.id = latest.max_id
        LEFT JOIN User u ON pc.userId = u.id
        WHERE pc.canvasId = ${canvasIdNum} ${layerFilter}
      `) as any[];

      const pixelMap = new Map<string, any>();
      for (const change of latestChanges) {
        const key = `${change.x},${change.y}`;
        pixelMap.set(key, {
          x: change.x,
          y: change.y,
          color: change.color,
          lastModifiedBy: change.username ? { id: change.userId, username: change.username, avatar: change.avatar } : null,
          lastModifiedAt: change.createdAt,
          layerId: change.layerId,
        });
      }

      const pixels: any[] = [];
      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          const key = `${x},${y}`;
          if (pixelMap.has(key)) {
            pixels.push(pixelMap.get(key));
          } else {
            pixels.push({ x, y, color: '#FFFFFF', lastModifiedBy: null, lastModifiedAt: null, layerId: null });
          }
        }
      }
      return pixels;
    },

    getLayers: async (_: any, { canvasId }: { canvasId: string }, ctx: Context) => {
      const canvas = await ctx.prisma.canvas.findUnique({ where: { id: parseInt(canvasId) } });
      if (!canvas) {
        throw new GraphQLError('画布不存在', { extensions: { code: 'NOT_FOUND' } });
      }

      const layers = await ctx.prisma.layer.findMany({
        where: { canvasId: parseInt(canvasId) },
        orderBy: [{ zIndex: 'asc' }, { createdAt: 'asc' }],
        include: { user: true },
      });

      if (layers.length === 0) {
        const auth = ctx.currentUser;
        const defaultLayer = await ctx.prisma.layer.create({
          data: {
            canvasId: parseInt(canvasId),
            name: '背景层',
            zIndex: 0,
            userId: auth?.userId || 1,
          },
          include: { user: true },
        });
        return [defaultLayer];
      }

      return layers;
    },

    getLayer: async (_: any, { id }: { id: string }, ctx: Context) => {
      const layer = await ctx.prisma.layer.findUnique({
        where: { id: parseInt(id) },
        include: { user: true },
      });
      if (!layer) {
        throw new GraphQLError('图层不存在', { extensions: { code: 'NOT_FOUND' } });
      }
      return layer;
    },

    getPixelHistory: async (
      _: any,
      { x, y, canvasId, layerId, limit = 50, offset = 0 }: { x: number; y: number; canvasId: string; layerId?: string; limit?: number; offset?: number },
      ctx: Context
    ) => {
      const where: any = { x, y, canvasId: parseInt(canvasId) };
      if (layerId) where.layerId = parseInt(layerId);
      return ctx.prisma.pixelChange.findMany({
        where,
        include: { user: true, layer: true },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      });
    },

    getUserPixelHistory: async (
      _: any,
      { userId, canvasId, layerId, limit = 50, offset = 0 }: { userId: string; canvasId?: string; layerId?: string; limit?: number; offset?: number },
      ctx: Context
    ) => {
      const where: any = { userId: parseInt(userId) };
      if (canvasId) where.canvasId = parseInt(canvasId);
      if (layerId) where.layerId = parseInt(layerId);
      return ctx.prisma.pixelChange.findMany({
        where,
        include: { user: true, layer: true },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      });
    },

    getCanvasHistory: async (
      _: any,
      { canvasId, layerId, limit = 100, offset = 0 }: { canvasId: string; layerId?: string; limit?: number; offset?: number },
      ctx: Context
    ) => {
      const where: any = { canvasId: parseInt(canvasId) };
      if (layerId) where.layerId = parseInt(layerId);
      return ctx.prisma.pixelChange.findMany({
        where,
        include: { user: true, layer: true },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      });
    },

    getReferenceArtworks: async (_: any, __: any, ctx: Context) => {
      return ctx.prisma.referenceArtwork.findMany({
        orderBy: { createdAt: 'desc' },
      });
    },

    checkPlagiarism: async (
      _: any,
      { canvasId, layerId, threshold = 0.9 }: { canvasId: string; layerId?: string; threshold?: number },
      ctx: Context
    ) => {
      ensureAuthenticated(ctx);
      const canvas = await ctx.prisma.canvas.findUnique({ where: { id: parseInt(canvasId) } });
      if (!canvas) {
        throw new GraphQLError('画布不存在', { extensions: { code: 'NOT_FOUND' } });
      }

      const canvasIdNum = parseInt(canvasId);
      let layerFilter = '';
      if (layerId) {
        layerFilter = `AND pc.layerId = ${parseInt(layerId)}`;
      }

      const latestChanges = await ctx.prisma.$queryRawUnsafe(`
        SELECT pc.x, pc.y, pc.color
        FROM PixelChange pc
        INNER JOIN (
          SELECT x, y, MAX(id) as max_id
          FROM PixelChange
          WHERE canvasId = ${canvasIdNum} ${layerFilter}
          GROUP BY x, y
        ) latest ON pc.id = latest.max_id
        WHERE pc.canvasId = ${canvasIdNum} ${layerFilter}
      `) as Array<{ x: number; y: number; color: string }>;

      return checkPlagiarism(latestChanges, canvas.width, canvas.height, threshold);
    },

    getOnlineUsers: async (_: any, __: any, ctx: Context) => {
      const userIds = Array.from(onlineUsers.keys());
      if (userIds.length === 0) return [];
      return ctx.prisma.user.findMany({
        where: { id: { in: userIds } },
      });
    },

    exportNftMetadata: async (
      _: any,
      { canvasId, authorName, authorWallet, description, layerIds }: { canvasId: string; authorName?: string; authorWallet?: string; description?: string; layerIds?: string[] },
      ctx: Context
    ) => {
      ensureAuthenticated(ctx);

      const canvas = await ctx.prisma.canvas.findUnique({ where: { id: parseInt(canvasId) } });
      if (!canvas) {
        throw new GraphQLError('画布不存在', { extensions: { code: 'NOT_FOUND' } });
      }

      const user = await ctx.prisma.user.findUnique({ where: { id: ctx.currentUser!.userId } });

      let layerFilter = '';
      if (layerIds && layerIds.length > 0) {
        const ids = layerIds.map((id) => parseInt(id)).join(',');
        layerFilter = `AND pc.layerId IN (${ids})`;
      }

      const userPixelChanges = await ctx.prisma.pixelChange.findMany({
        where: {
          userId: ctx.currentUser!.userId,
          canvasId: parseInt(canvasId),
          ...(layerIds && layerIds.length > 0
            ? { layerId: { in: layerIds.map((id) => parseInt(id)) } }
            : {}),
        },
        select: { x: true, y: true, color: true, createdAt: true },
      });

      if (userPixelChanges.length === 0) {
        throw new GraphQLError('您还没有在此画布上绘制任何像素，无法导出版权', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const latestChanges = await ctx.prisma.$queryRawUnsafe(`
        SELECT pc.x, pc.y, pc.color
        FROM PixelChange pc
        INNER JOIN (
          SELECT x, y, MAX(id) as max_id
          FROM PixelChange
          WHERE canvasId = ${parseInt(canvasId)} AND userId = ${ctx.currentUser!.userId} ${layerFilter}
          GROUP BY x, y
        ) latest ON pc.id = latest.max_id
        WHERE pc.canvasId = ${parseInt(canvasId)} AND pc.userId = ${ctx.currentUser!.userId} ${layerFilter}
      `) as Array<{ x: number; y: number; color: string }>;

      const imageBase64 = await pixelsToBase64Image(latestChanges, canvas.width, canvas.height);

      return createNftMetadata({
        canvasName: canvas.name,
        authorName: authorName || user?.username || 'Anonymous',
        authorWallet: authorWallet || '',
        description: description || `像素艺术作品 - 由 ${authorName || user?.username} 在 ${canvas.name} 上创作，共 ${latestChanges.length} 个像素`,
        pixels: latestChanges,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        userId: ctx.currentUser!.userId,
      });
    },
  },

  Mutation: {
    register: async (
      _: any,
      { username, password, email }: { username: string; password: string; email?: string },
      ctx: Context
    ) => {
      if (!username || username.length < 3) {
        throw new GraphQLError('用户名至少需要3个字符', { extensions: { code: 'BAD_USER_INPUT' } });
      }
      if (!password || password.length < 6) {
        throw new GraphQLError('密码至少需要6个字符', { extensions: { code: 'BAD_USER_INPUT' } });
      }

      const existingUser = await ctx.prisma.user.findUnique({ where: { username } });
      if (existingUser) {
        throw new GraphQLError('用户名已被使用', { extensions: { code: 'BAD_USER_INPUT' } });
      }

      if (email) {
        const existingEmail = await ctx.prisma.user.findUnique({ where: { email } });
        if (existingEmail) {
          throw new GraphQLError('邮箱已被注册', { extensions: { code: 'BAD_USER_INPUT' } });
        }
      }

      const passwordHash = await hashPassword(password);
      const user = await ctx.prisma.user.create({
        data: { username, email, passwordHash },
      });

      const token = generateToken({ userId: user.id, username: user.username });

      await ctx.prisma.session.create({
        data: {
          token,
          userId: user.id,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });

      return { token, user };
    },

    login: async (
      _: any,
      { username, password }: { username: string; password: string },
      ctx: Context
    ) => {
      const user = await ctx.prisma.user.findUnique({ where: { username } });
      if (!user) {
        throw new GraphQLError('用户名或密码错误', { extensions: { code: 'BAD_USER_INPUT' } });
      }

      const isValid = await comparePassword(password, user.passwordHash);
      if (!isValid) {
        throw new GraphQLError('用户名或密码错误', { extensions: { code: 'BAD_USER_INPUT' } });
      }

      const token = generateToken({ userId: user.id, username: user.username });

      await ctx.prisma.session.create({
        data: {
          token,
          userId: user.id,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });

      return { token, user };
    },

    logout: async (_: any, __: any, ctx: Context) => {
      if (!ctx.currentUser) return false;
      // Token will expire naturally, but we could add to blacklist if needed
      const entry = onlineUsers.get(ctx.currentUser.userId);
      if (entry) {
        entry.wsCount = 0;
        onlineUsers.delete(ctx.currentUser.userId);
        ctx.pubsub.publish(USER_LEFT, { userLeft: String(ctx.currentUser.userId) });
      }
      return true;
    },

    updateUser: async (
      _: any,
      { avatar, bio }: { avatar?: string; bio?: string },
      ctx: Context
    ) => {
      const auth = ensureAuthenticated(ctx);
      return ctx.prisma.user.update({
        where: { id: auth.userId },
        data: {
          ...(avatar !== undefined && { avatar }),
          ...(bio !== undefined && { bio }),
        },
      });
    },

    createCanvas: async (
      _: any,
      { name, width = GRID_SIZE, height = GRID_SIZE, description }: { name: string; width?: number; height?: number; description?: string },
      ctx: Context
    ) => {
      ensureAuthenticated(ctx);
      return ctx.prisma.canvas.create({
        data: { name, width, height, description, isActive: false },
      });
    },

    activateCanvas: async (_: any, { id }: { id: string }, ctx: Context) => {
      ensureAuthenticated(ctx);
      await ctx.prisma.canvas.updateMany({ data: { isActive: false } });
      return ctx.prisma.canvas.update({
        where: { id: parseInt(id) },
        data: { isActive: true },
      });
    },

    createLayer: async (
      _: any,
      { canvasId, name }: { canvasId: string; name: string },
      ctx: Context
    ) => {
      const auth = ensureAuthenticated(ctx);
      const canvas = await ctx.prisma.canvas.findUnique({
        where: { id: parseInt(canvasId) },
        include: { layers: true },
      });
      if (!canvas) {
        throw new GraphQLError('画布不存在', { extensions: { code: 'NOT_FOUND' } });
      }

      const maxZIndex = canvas.layers.length > 0
        ? Math.max(...canvas.layers.map((l: any) => l.zIndex))
        : -1;

      const layer = await ctx.prisma.layer.create({
        data: {
          canvasId: parseInt(canvasId),
          name,
          zIndex: maxZIndex + 1,
          userId: auth.userId,
        },
        include: { user: true },
      });

      ctx.pubsub.publish(LAYER_UPDATED, { layerUpdated: layer });
      return layer;
    },

    updateLayer: async (
      _: any,
      { id, name, isVisible, isLocked, opacity, zIndex }: {
        id: string;
        name?: string;
        isVisible?: boolean;
        isLocked?: boolean;
        opacity?: number;
        zIndex?: number;
      },
      ctx: Context
    ) => {
      const auth = ensureAuthenticated(ctx);
      const layer = await ctx.prisma.layer.findUnique({
        where: { id: parseInt(id) },
      });
      if (!layer) {
        throw new GraphQLError('图层不存在', { extensions: { code: 'NOT_FOUND' } });
      }

      if (layer.userId !== auth.userId) {
        throw new GraphQLError('只能修改自己创建的图层', { extensions: { code: 'FORBIDDEN' } });
      }

      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (isVisible !== undefined) updateData.isVisible = isVisible;
      if (isLocked !== undefined) updateData.isLocked = isLocked;
      if (opacity !== undefined) updateData.opacity = Math.max(0, Math.min(1, opacity));
      if (zIndex !== undefined) updateData.zIndex = zIndex;

      const updatedLayer = await ctx.prisma.layer.update({
        where: { id: parseInt(id) },
        data: updateData,
        include: { user: true },
      });

      ctx.pubsub.publish(LAYER_UPDATED, { layerUpdated: updatedLayer });
      return updatedLayer;
    },

    deleteLayer: async (_: any, { id }: { id: string }, ctx: Context) => {
      const auth = ensureAuthenticated(ctx);
      const layer = await ctx.prisma.layer.findUnique({
        where: { id: parseInt(id) },
        include: { canvas: true },
      });
      if (!layer) {
        throw new GraphQLError('图层不存在', { extensions: { code: 'NOT_FOUND' } });
      }
      if (layer.userId !== auth.userId) {
        throw new GraphQLError('只能删除自己创建的图层', { extensions: { code: 'FORBIDDEN' } });
      }

      const canvasId = layer.canvasId;
      await ctx.prisma.layer.delete({ where: { id: parseInt(id) } });
      ctx.pubsub.publish(LAYER_DELETED, { layerDeleted: id });
      return true;
    },

    mergeLayers: async (
      _: any,
      { sourceLayerIds, targetLayerId }: { sourceLayerIds: string[]; targetLayerId: string },
      ctx: Context
    ) => {
      const auth = ensureAuthenticated(ctx);

      const targetLayer = await ctx.prisma.layer.findUnique({
        where: { id: parseInt(targetLayerId) },
      });
      if (!targetLayer) {
        throw new GraphQLError('目标图层不存在', { extensions: { code: 'NOT_FOUND' } });
      }
      if (targetLayer.userId !== auth.userId) {
        throw new GraphQLError('只能合并到自己的图层', { extensions: { code: 'FORBIDDEN' } });
      }

      const sourceIds = sourceLayerIds.map((id) => parseInt(id));
      const canvasId = targetLayer.canvasId;

      const sourceLayers = await ctx.prisma.layer.findMany({
        where: { id: { in: sourceIds }, canvasId },
      });
      if (sourceLayers.length !== sourceLayerIds.length) {
        throw new GraphQLError('部分源图层不存在', { extensions: { code: 'NOT_FOUND' } });
      }

      const pixelMap = new Map<string, { x: number; y: number; color: string; layerId: number }>();

      const allLayerIds = [...sourceIds, parseInt(targetLayerId)];
      const allLayers = await ctx.prisma.layer.findMany({
        where: { id: { in: allLayerIds } },
        orderBy: { zIndex: 'asc' },
      });

      for (const layer of allLayers) {
        const layerChanges = await ctx.prisma.$queryRawUnsafe(`
          SELECT pc.x, pc.y, pc.color
          FROM PixelChange pc
          INNER JOIN (
            SELECT x, y, MAX(id) as max_id
            FROM PixelChange
            WHERE canvasId = ${canvasId} AND layerId = ${layer.id}
            GROUP BY x, y
          ) latest ON pc.id = latest.max_id
          WHERE pc.canvasId = ${canvasId} AND pc.layerId = ${layer.id}
        `) as Array<{ x: number; y: number; color: string }>;

        for (const change of layerChanges) {
          if (change.color !== '#FFFFFF') {
            const key = `${change.x},${change.y}`;
            pixelMap.set(key, { ...change, layerId: parseInt(targetLayerId) });
          }
        }
      }

      const pixels = Array.from(pixelMap.values());
      const createdChanges: any[] = [];

      for (const pixel of pixels) {
        const result = await pixelQueue.enqueue({
          x: pixel.x,
          y: pixel.y,
          canvasId,
          color: pixel.color,
          userId: auth.userId,
          username: auth.username,
          layerId: parseInt(targetLayerId),
        });
        createdChanges.push(result);

        const payload: PixelUpdatedPayload = {
          id: result.id,
          x: pixel.x,
          y: pixel.y,
          color: pixel.color,
          userId: auth.userId,
          username: result.user?.username || auth.username,
          canvasId,
          layerId: parseInt(targetLayerId),
          createdAt: result.createdAt.toISOString(),
        };
        ctx.pubsub.publish(PIXEL_UPDATED, { pixelUpdated: payload });
      }

      for (const sourceId of sourceIds) {
        if (sourceId !== parseInt(targetLayerId)) {
          await ctx.prisma.layer.delete({ where: { id: sourceId } });
          ctx.pubsub.publish(LAYER_DELETED, { layerDeleted: String(sourceId) });
        }
      }

      return createdChanges;
    },

    flattenLayer: async (
      _: any,
      { id, intoLayerId }: { id: string; intoLayerId?: string },
      ctx: Context
    ) => {
      const auth = ensureAuthenticated(ctx);
      const layer = await ctx.prisma.layer.findUnique({
        where: { id: parseInt(id) },
        include: { canvas: true },
      });
      if (!layer) {
        throw new GraphQLError('图层不存在', { extensions: { code: 'NOT_FOUND' } });
      }
      if (layer.userId !== auth.userId) {
        throw new GraphQLError('只能合并自己的图层', { extensions: { code: 'FORBIDDEN' } });
      }

      let targetId: number;
      if (intoLayerId) {
        targetId = parseInt(intoLayerId);
        const target = await ctx.prisma.layer.findUnique({ where: { id: targetId } });
        if (!target || target.canvasId !== layer.canvasId) {
          throw new GraphQLError('目标图层无效', { extensions: { code: 'BAD_USER_INPUT' } });
        }
      } else {
        const allLayers = await ctx.prisma.layer.findMany({
          where: { canvasId: layer.canvasId },
          orderBy: { zIndex: 'asc' },
        });
        const idx = allLayers.findIndex((l) => l.id === layer.id);
        if (idx <= 0) {
          throw new GraphQLError('已是最底层，无法向下合并', { extensions: { code: 'BAD_USER_INPUT' } });
        }
        targetId = allLayers[idx - 1].id;
      }

      const targetLayer = await ctx.prisma.layer.findUnique({
        where: { id: targetId },
      });
      if (!targetLayer || targetLayer.userId !== auth.userId) {
        throw new GraphQLError('目标图层无效或无权限', { extensions: { code: 'FORBIDDEN' } });
      }

      const canvasId = layer.canvasId;
      const sourceId = parseInt(id);

      const pixelMap = new Map<string, { x: number; y: number; color: string }>();

      const layerIds = [sourceId, targetId];
      const allLayers = await ctx.prisma.layer.findMany({
        where: { id: { in: layerIds } },
        orderBy: { zIndex: 'asc' },
      });

      for (const l of allLayers) {
        const layerChanges = await ctx.prisma.$queryRawUnsafe(`
          SELECT pc.x, pc.y, pc.color
          FROM PixelChange pc
          INNER JOIN (
            SELECT x, y, MAX(id) as max_id
            FROM PixelChange
            WHERE canvasId = ${canvasId} AND layerId = ${l.id}
            GROUP BY x, y
          ) latest ON pc.id = latest.max_id
          WHERE pc.canvasId = ${canvasId} AND pc.layerId = ${l.id}
        `) as Array<{ x: number; y: number; color: string }>;

        for (const change of layerChanges) {
          if (change.color !== '#FFFFFF') {
            const key = `${change.x},${change.y}`;
            pixelMap.set(key, change);
          }
        }
      }

      const pixels = Array.from(pixelMap.values());
      for (const pixel of pixels) {
        const result = await pixelQueue.enqueue({
          x: pixel.x,
          y: pixel.y,
          canvasId,
          color: pixel.color,
          userId: auth.userId,
          username: auth.username,
          layerId: targetId,
        });

        const payload: PixelUpdatedPayload = {
          id: result.id,
          x: pixel.x,
          y: pixel.y,
          color: pixel.color,
          userId: auth.userId,
          username: result.user?.username || auth.username,
          canvasId,
          layerId: targetId,
          createdAt: result.createdAt.toISOString(),
        };
        ctx.pubsub.publish(PIXEL_UPDATED, { pixelUpdated: payload });
      }

      await ctx.prisma.layer.delete({ where: { id: sourceId } });
      ctx.pubsub.publish(LAYER_DELETED, { layerDeleted: String(sourceId) });

      return ctx.prisma.layer.findUnique({
        where: { id: targetId },
        include: { user: true },
      });
    },

    addReferenceArtwork: async (
      _: any,
      { name, author, description, width, height, pixels }: {
        name: string;
        author?: string;
        description?: string;
        width: number;
        height: number;
        pixels: Array<{ x: number; y: number; color: string }>;
      },
      ctx: Context
    ) => {
      ensureAuthenticated(ctx);
      return addReferenceArtwork(name, author, description, width, height, pixels);
    },

    deleteReferenceArtwork: async (_: any, { id }: { id: string }, ctx: Context) => {
      ensureAuthenticated(ctx);
      await ctx.prisma.referenceArtwork.delete({ where: { id: parseInt(id) } });
      return true;
    },

    setPixel: async (
      _: any,
      { x, y, color, canvasId, layerId }: { x: number; y: number; color: string; canvasId: string; layerId?: string },
      ctx: Context
    ) => {
      const auth = ensureAuthenticated(ctx);

      if (!isValidColor(color)) {
        throw new GraphQLError('无效的颜色格式，需要十六进制颜色如 #FF0000', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const canvas = await ctx.prisma.canvas.findUnique({ where: { id: parseInt(canvasId) } });
      if (!canvas) {
        throw new GraphQLError('画布不存在', { extensions: { code: 'NOT_FOUND' } });
      }

      validateCoords(x, y, canvas.width, canvas.height);

      let layerIdNum: number | null = null;
      if (layerId) {
        const layer = await ctx.prisma.layer.findUnique({
          where: { id: parseInt(layerId) },
        });
        if (!layer) {
          throw new GraphQLError('图层不存在', { extensions: { code: 'NOT_FOUND' } });
        }
        if (layer.canvasId !== parseInt(canvasId)) {
          throw new GraphQLError('图层不属于该画布', { extensions: { code: 'BAD_USER_INPUT' } });
        }
        if (layer.isLocked && layer.userId !== auth.userId) {
          throw new GraphQLError('该图层已被锁定', { extensions: { code: 'FORBIDDEN' } });
        }
        layerIdNum = layer.id;
      }

      const canvasIdNum = parseInt(canvasId);
      const colorUpper = color.toUpperCase();

      const pixelChange = await pixelQueue.enqueue({
        x,
        y,
        canvasId: canvasIdNum,
        color: colorUpper,
        userId: auth.userId,
        username: auth.username,
        layerId: layerIdNum,
      });

      const payload: PixelUpdatedPayload = {
        id: pixelChange.id,
        x,
        y,
        color: colorUpper,
        userId: auth.userId,
        username: pixelChange.user?.username || auth.username,
        canvasId: canvasIdNum,
        layerId: layerIdNum,
        createdAt: pixelChange.createdAt.toISOString(),
      };

      ctx.pubsub.publish(PIXEL_UPDATED, { pixelUpdated: payload });

      return pixelChange;
    },

    setPixelsBatch: async (
      _: any,
      { pixels, canvasId, layerId }: { pixels: Array<{ x: number; y: number; color: string }>; canvasId: string; layerId?: string },
      ctx: Context
    ) => {
      const auth = ensureAuthenticated(ctx);
      const canvas = await ctx.prisma.canvas.findUnique({ where: { id: parseInt(canvasId) } });
      if (!canvas) {
        throw new GraphQLError('画布不存在', { extensions: { code: 'NOT_FOUND' } });
      }

      let layerIdNum: number | null = null;
      if (layerId) {
        const layer = await ctx.prisma.layer.findUnique({
          where: { id: parseInt(layerId) },
        });
        if (!layer || layer.canvasId !== parseInt(canvasId)) {
          throw new GraphQLError('图层无效或不存在', { extensions: { code: 'BAD_USER_INPUT' } });
        }
        if (layer.isLocked && layer.userId !== auth.userId) {
          throw new GraphQLError('该图层已被锁定', { extensions: { code: 'FORBIDDEN' } });
        }
        layerIdNum = layer.id;
      }

      if (pixels.length > 100) {
        throw new GraphQLError('单次批量绘制最多100个像素', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      for (const p of pixels) {
        validateCoords(p.x, p.y, canvas.width, canvas.height);
        if (!isValidColor(p.color)) {
          throw new GraphQLError(`无效的颜色格式: ${p.color}`, {
            extensions: { code: 'BAD_USER_INPUT' },
          });
        }
      }

      const canvasIdNum = parseInt(canvasId);
      const results: any[] = [];
      const now = new Date();

      for (const p of pixels) {
        const colorUpper = p.color.toUpperCase();
        const result = await pixelQueue.enqueue({
          x: p.x,
          y: p.y,
          canvasId: canvasIdNum,
          color: colorUpper,
          userId: auth.userId,
          username: auth.username,
          layerId: layerIdNum,
        });
        results.push(result);

        const payload: PixelUpdatedPayload = {
          id: result.id,
          x: p.x,
          y: p.y,
          color: colorUpper,
          userId: auth.userId,
          username: result.user?.username || auth.username,
          canvasId: canvasIdNum,
          layerId: layerIdNum,
          createdAt: result.createdAt.toISOString(),
        };
        ctx.pubsub.publish(PIXEL_UPDATED, { pixelUpdated: payload });
      }

      return results;
    },

    downloadNftJson: async (
      _: any,
      { canvasId, authorName, authorWallet, description, layerIds }: { canvasId: string; authorName?: string; authorWallet?: string; description?: string; layerIds?: string[] },
      ctx: Context
    ) => {
      const auth = ensureAuthenticated(ctx);

      const canvas = await ctx.prisma.canvas.findUnique({ where: { id: parseInt(canvasId) } });
      if (!canvas) {
        throw new GraphQLError('画布不存在', { extensions: { code: 'NOT_FOUND' } });
      }

      const user = await ctx.prisma.user.findUnique({ where: { id: auth.userId } });
      const latestChanges = await ctx.prisma.$queryRawUnsafe(`
        SELECT pc.x, pc.y, pc.color
        FROM PixelChange pc
        INNER JOIN (
          SELECT x, y, MAX(createdAt) as max_created
          FROM PixelChange
          WHERE canvasId = ${parseInt(canvasId)} AND userId = ${auth.userId}
          GROUP BY x, y
        ) latest ON pc.x = latest.x AND pc.y = latest.y AND pc.createdAt = latest.max_created
        WHERE pc.canvasId = ${parseInt(canvasId)} AND pc.userId = ${auth.userId}
      `) as Array<{ x: number; y: number; color: string }>;

      if (latestChanges.length === 0) {
        throw new GraphQLError('您还没有绘制任何像素', { extensions: { code: 'BAD_USER_INPUT' } });
      }

      const imageBase64 = await pixelsToBase64Image(latestChanges, canvas.width, canvas.height);

      const metadata = createNftMetadata({
        canvasName: canvas.name,
        authorName: authorName || user?.username || 'Anonymous',
        authorWallet: authorWallet || '',
        description: description || `像素艺术作品`,
        pixels: latestChanges,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        userId: auth.userId,
      });

      return JSON.stringify(metadata, null, 2);
    },
  },

  Subscription: {
    pixelUpdated: {
      subscribe: async (_parent: any, args: { canvasId?: string; layerId?: string }, ctx: Context) => {
        const asyncIterator = ctx.pubsub.asyncIterator([PIXEL_UPDATED]);
        if (ctx.currentUser) {
          const userId = ctx.currentUser.userId;
          if (!onlineUsers.has(userId)) {
            const user = await ctx.prisma.user.findUnique({ where: { id: userId } });
            if (user) {
              onlineUsers.set(userId, { user, wsCount: 1 });
              ctx.pubsub.publish(USER_JOINED, { userJoined: user });
            }
          } else {
            onlineUsers.get(userId)!.wsCount++;
          }
        }
        return asyncIterator;
      },
      resolve: (payload: any, args: { canvasId?: string; layerId?: string }) => {
        if (args.canvasId && payload.pixelUpdated.canvasId !== parseInt(args.canvasId)) {
          return null;
        }
        if (args.layerId && payload.pixelUpdated.layerId !== parseInt(args.layerId)) {
          return null;
        }
        return payload.pixelUpdated;
      },
    },

    layerUpdated: {
      subscribe: (_parent: any, args: { canvasId?: string }, ctx: Context) => {
        return ctx.pubsub.asyncIterator([LAYER_UPDATED]);
      },
      resolve: (payload: any, args: { canvasId?: string }) => {
        if (args.canvasId && payload.layerUpdated.canvasId !== parseInt(args.canvasId)) {
          return null;
        }
        return payload.layerUpdated;
      },
    },

    layerDeleted: {
      subscribe: (_parent: any, args: { canvasId?: string }, ctx: Context) => {
        return ctx.pubsub.asyncIterator([LAYER_DELETED]);
      },
    },

    userJoined: {
      subscribe: (_parent: any, _args: any, ctx: Context) => {
        return ctx.pubsub.asyncIterator([USER_JOINED]);
      },
    },

    userLeft: {
      subscribe: (_parent: any, _args: any, ctx: Context) => {
        return ctx.pubsub.asyncIterator([USER_LEFT]);
      },
    },
  },

  Canvas: {
    layers: async (parent: any, _: any, ctx: Context) => {
      return ctx.prisma.layer.findMany({
        where: { canvasId: parent.id },
        orderBy: [{ zIndex: 'asc' }, { createdAt: 'asc' }],
        include: { user: true },
      });
    },
  },

  Layer: {
    user: async (parent: any, _: any, ctx: Context) => {
      if (parent.user) return parent.user;
      return ctx.prisma.user.findUnique({ where: { id: parent.userId } });
    },
  },

  PixelChange: {
    user: async (parent: any, _: any, ctx: Context) => {
      if (parent.user) return parent.user;
      return ctx.prisma.user.findUnique({ where: { id: parent.userId } });
    },
    layer: async (parent: any, _: any, ctx: Context) => {
      if (!parent.layerId) return null;
      if (parent.layer) return parent.layer;
      return ctx.prisma.layer.findUnique({ where: { id: parent.layerId } });
    },
  },
};

export { PIXEL_UPDATED, LAYER_UPDATED, LAYER_DELETED, USER_JOINED, USER_LEFT, onlineUsers };
