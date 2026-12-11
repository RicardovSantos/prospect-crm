FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js db.js auth.js ./
COPY public ./public
# Roda como usuario nao-root (a imagem node ja traz o usuario 'node').
USER node
EXPOSE 3000
# Confirma que o app responde E fala com o banco (endpoint /healthz).
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD node -e "fetch('http://localhost:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
