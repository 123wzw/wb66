# 像素画全栈平台

一个支持实时协作的像素画系统，包含用户认证、历史记录和版权导出功能。

## 技术栈

### 后端
- Node.js + TypeScript
- GraphQL (Apollo Server)
- Prisma ORM + MySQL
- WebSocket (实时广播)

### 前端
- React + TypeScript
- Canvas API (128x128 像素网格)
- Apollo Client (GraphQL + WebSocket)
- Tailwind CSS

## 快速开始

### 1. 安装依赖

```bash
npm run install:all
```

### 2. 配置数据库

编辑 `server/.env` 文件，设置 MySQL 连接信息：

```
DATABASE_URL="mysql://username:password@localhost:3306/pixel_art"
JWT_SECRET="your-secret-key"
PORT=4000
```

### 3. 初始化数据库

```bash
cd server
npx prisma migrate dev --name init
npx prisma generate
```

### 4. 启动开发服务器

```bash
# 同时启动前后端
npm run dev

# 或分别启动
npm run dev:server  # 后端 http://localhost:4000
npm run dev:client  # 前端 http://localhost:5173
```

## 功能特性

- 🎨 128x128 像素画布，支持多种颜色绘制
- 👥 实时协作：WebSocket 广播所有像素修改
- 🔐 用户登录系统（基于 JWT）
- 📜 像素修改历史记录
- 💾 版权导出：生成 NFT 元数据 JSON 文件
- 🎯 画布缩放和平移查看
