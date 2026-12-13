FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --legacy-peer-deps
COPY . .
RUN npm run build && npm --prefix server run build

FROM node:22-alpine AS production
ENV NODE_ENV=production PORT=2567
WORKDIR /app
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev --legacy-peer-deps && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/AGENT_INSTRUCTIONS.md ./AGENT_INSTRUCTIONS.md
COPY --from=build /app/docs/agent-instructions.md ./docs/agent-instructions.md
WORKDIR /app/server
USER node
EXPOSE 2567
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.RUNE_TACTICS_PORT||process.env.PORT||2567)+'/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node", "dist/index.js"]
