#!/usr/bin/env bash
# ── TheObras — deploy em produção ────────────────────────────────────────────
set -euo pipefail

cd "$(dirname "$0")"

COMPOSE="docker compose -f docker-compose.prod.yml"

echo "▸ Atualizando código (git pull)..."
git pull --ff-only

echo "▸ Parando containers atuais..."
$COMPOSE down

echo "▸ Reconstruindo imagens..."
$COMPOSE build --pull

echo "▸ Subindo containers..."
$COMPOSE up -d

echo "▸ Aguardando banco ficar pronto..."
sleep 5

echo "▸ Aplicando migrations do Prisma..."
$COMPOSE exec -T server npx prisma migrate deploy

echo "▸ Status dos serviços:"
$COMPOSE ps

echo "✓ Deploy concluído."
