FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY scripts ./scripts
COPY server ./server
COPY dist ./dist
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8083 DATA_DIR=/data
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 8083
CMD ["node", "scripts/serve.js"]
