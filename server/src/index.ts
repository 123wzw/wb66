import 'dotenv/config';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { useServer } from 'graphql-ws/lib/use/ws';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import express from 'express';
import cors from 'cors';
import { PubSub } from 'graphql-subscriptions';

import { typeDefs } from './schema';
import { resolvers } from './resolvers';
import prisma from './prisma';
import { extractTokenFromHeader, verifyToken } from './auth';
import { Context, AuthPayload } from './types';
import { initReferenceArtworks } from './plagiarismDetector';

const PORT = parseInt(process.env.PORT || '4000');
const pubsub = new PubSub();

async function main() {
  const app = express();
  const httpServer = createServer(app);

  const schema = makeExecutableSchema({ typeDefs, resolvers });

  const wsServer = new WebSocketServer({
    server: httpServer,
    path: '/graphql',
  });

  const getDynamicContext = async (ctx: any): Promise<Context> => {
    let currentUser: AuthPayload | null = null;

    const authHeader = ctx?.connectionParams?.Authorization || ctx?.request?.headers?.authorization;
    const token = extractTokenFromHeader(authHeader);
    if (token) {
      currentUser = verifyToken(token);
    }

    return {
      prisma,
      pubsub,
      currentUser,
    };
  };

  const serverCleanup = useServer(
    {
      schema,
      context: async (ctx) => getDynamicContext(ctx),
      onConnect: async (ctx) => {
        console.log('[WS] 新连接建立');
      },
      onDisconnect: async (ctx, code, reason) => {
        console.log(`[WS] 连接断开: code=${code}, reason=${reason}`);
      },
    },
    wsServer
  );

  const server = new ApolloServer({
    schema,
    plugins: [
      ApolloServerPluginDrainHttpServer({ httpServer }),
      {
        async serverWillStart() {
          return {
            async drainServer() {
              await serverCleanup.dispose();
            },
          };
        },
      },
    ],
  });

  await server.start();

  app.use(
    '/graphql',
    cors<cors.CorsRequest>({
      origin: ['http://localhost:5173', 'http://localhost:3000'],
      credentials: true,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
    express.json({ limit: '10mb' }),
    expressMiddleware(server, {
      context: async ({ req, res }): Promise<Context> => {
        let currentUser: AuthPayload | null = null;
        const token = extractTokenFromHeader(req.headers.authorization);
        if (token) {
          currentUser = verifyToken(token);
        }
        return {
          prisma,
          pubsub,
          currentUser,
        };
      },
    })
  );

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      prisma: prisma ? 'connected' : 'disconnected',
    });
  });

  app.get('/', (_req, res) => {
    res.json({
      name: 'Pixel Art Platform API',
      version: '2.0.0',
      features: ['Layers', 'Plagiarism Detection', 'NFT Export', 'Real-time Collaboration'],
      endpoints: {
        graphql: 'POST /graphql',
        subscriptions: 'ws://localhost:' + PORT + '/graphql',
        health: 'GET /health',
      },
    });
  });

  try {
    await initReferenceArtworks();
  } catch (e) {
    console.log('[警告] 初始化参考图案失败:', e);
  }

  await new Promise<void>((resolve) => httpServer.listen({ port: PORT }, resolve));

  console.log(`
╔══════════════════════════════════════════════════════════════╗
║           🎨 Pixel Art Platform v2.0 - Server Started        ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  🚀 GraphQL Endpoint:  http://localhost:${PORT}/graphql          ║
║  🔌 WebSocket (Subs):  ws://localhost:${PORT}/graphql           ║
║  💊 Health Check:       http://localhost:${PORT}/health           ║
║  📝 API Home:           http://localhost:${PORT}/                 ║
║                                                              ║
║  ✨ Features:                                               ║
║     • Multi-layer Support                                   ║
║     • Plagiarism Detection (dHash)                          ║
║     • Real-time Collaboration                              ║
║     • NFT Metadata Export                                   ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
  `);

  process.on('SIGINT', async () => {
    console.log('\n[关闭] 正在优雅关闭服务器...');
    await prisma.$disconnect();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('\n[关闭] 正在优雅关闭服务器...');
    await prisma.$disconnect();
    process.exit(0);
  });
}

main().catch(async (err) => {
  console.error('[错误] 服务器启动失败:', err);
  await prisma.$disconnect();
  process.exit(1);
});
