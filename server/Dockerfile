# ── TheObras Server ───────────────────────────────────────────────────────────
FROM node:20-alpine AS build

WORKDIR /app

# Dependências do sharp (libvips)
RUN apk add --no-cache python3 make g++ vips-dev

COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

COPY tsconfig.json ./
COPY src ./src

RUN npx prisma generate
RUN npx tsc

# ── Runtime ──────────────────────────────────────────────────────────────────
FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache vips

ENV NODE_ENV=production

COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev && npx prisma generate

COPY --from=build /app/dist ./dist

RUN mkdir -p /app/uploads
VOLUME ["/app/uploads"]

EXPOSE 3001

CMD ["node", "dist/index.js"]
