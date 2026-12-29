FROM node:20-alpine

WORKDIR /app

# 服务仅使用 Node 内置模块；保留 package.json 便于固定启动命令与后续扩展。
COPY package.json ./
COPY server.mjs ./

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8901

EXPOSE 8901

USER node

CMD ["node", "server.mjs"]
