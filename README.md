# TheObras

Sistema de Gestão de Obras, Manutenção e Projetos — SDU Sul / Prefeitura de Teresina.

## Stack

- **Backend:** Node.js + Express + TypeScript + Prisma + PostgreSQL (PostGIS)
- **Frontend:** React 18 + Vite + TypeScript + Tailwind + React Router + Leaflet + Recharts
- **Autenticação:** JWT (8h) + bcrypt, com perfis ADMIN, GESTOR, FISCAL e PUBLICO
- **IA:** Integração com Claude Opus 4.6 (Anthropic) para preenchimento automático de obras a partir de documentos
- **Infra:** Docker + Docker Compose + Nginx (reverse proxy)

---

## 📦 Módulos

| Módulo | Descrição |
|---|---|
| **Obras** | Cadastro completo com 4 seções: Identificação+Contrato, Localização, Licitação e Financeiro. Inclui aditivos, medições mensais (projetado vs realizado com gráfico) e anexos por categoria. |
| **Manutenção** | CRUD de solicitações com tipo (corretiva/preventiva/urgente/emergencial), prioridade e status. |
| **Projetos** | Acompanhamento de projetos por fase (estudo → aprovado) com timeline visual. |
| **Diário de Obras** | Registros diários por fiscal com fotos redimensionadas (sharp), clima, atividades. |
| **Relatórios** | Exportação PDF (pdfkit) e Excel (ExcelJS) de obras, manutenções e diário. |
| **Mapa** | Visualização geolocalizada com Leaflet + camadas (ruas/satélite/topo) + clusters. |
| **Acesso público** | `/publico` — visualização sem login (sem dados sensíveis). |
| **Admin** | Gestão de usuários (criar/editar/desativar/resetar senha) apenas para ADMIN. |
| **IA de extração** | 🪄 Upload de contrato/OS/relatório → Claude Opus 4.6 preenche o formulário. |

### Destaques do módulo Obras

- **Identificação + Contrato unificados** com licença ambiental, aditivos/reajustes/reequilíbrios
- **Localização** com busca por endereço (Nominatim/OSM), GPS do dispositivo, clique no mapa
- **Processo Licitatório** com 3 primeiras colocadas e valores, anexos categorizados
- **Dados Financeiros** com Valor Atualizado e % Execução calculados em tempo real (Total Medido / Valor Atualizado × 100)
- **Aba Medições** com tabela mensal editável (upsert por mês/ano) e gráfico de colunas sobrepostas (projetado vs realizado) via Recharts
- **Anexos por categoria** (LICITAÇÃO, CONTRATO, ADITIVO, MEDIÇÃO, GERAL) com upload drag & drop
- **Preenchimento com IA** — opcional, requer chave Anthropic; lê PDFs nativamente sem OCR

---

## 🛠️ Desenvolvimento

### Requisitos
- Docker Desktop
- Node.js 18+
- npm

### 1. Configure as variáveis de ambiente
```bash
cp .env.example server/.env
```
Edite `server/.env` conforme necessário. Se quiser usar a extração por IA, adicione sua chave Anthropic (veja seção [IA](#-preenchimento-inteligente-com-ia) abaixo).

### 2. Suba o banco
```bash
docker compose up -d
```

### 3. Instale as dependências
```bash
cd server && npm install
cd ../client && npm install
```

### 4. Migrations e seed
```bash
cd server
npx prisma migrate dev --name init
npx prisma db seed
```

### 5. Rode o projeto (dois terminais)

**Backend** (porta 3001):
```bash
cd server && npm run dev
```

**Frontend** (porta 5173):
```bash
cd client && npm run dev
```

Acesse: http://localhost:5173

### Credenciais padrão (admin)
- Email: `admin@sdusul.teresina.pi.gov.br`
- Senha: `mudar@123`

### Acesso público (sem login)
http://localhost:5173/publico

---

## 🤖 Preenchimento Inteligente com IA

O botão "Preencher com IA" na tela de Nova Obra lê documentos PDF/imagens (contrato, ordem de serviço, relatório de licitação) e preenche ~30 campos do formulário automaticamente usando Claude Opus 4.6.

### Como habilitar

1. Crie uma chave em https://console.anthropic.com/settings/keys
2. Compre créditos pré-pagos em https://console.anthropic.com/settings/billing (mínimo $5 USD)
3. Edite [server/.env](server/.env) e cole:
   ```
   ANTHROPIC_API_KEY="sk-ant-api03-..."
   ```
4. Reinicie o backend

### Custo aproximado

- Cada extração (contrato ~10 páginas + OS + relatório): ~$0,10 a $0,20
- Com prompt caching (a partir da segunda chamada com mesmo sistema prompt): cai para ~$0,05

### Se desabilitado

Sem `ANTHROPIC_API_KEY` configurada, a rota `/api/obras/extrair-ia` retorna 503 e o resto do sistema funciona normalmente. Os usuários apenas não verão o preenchimento automático funcionar — ainda podem cadastrar obras manualmente.

### Boas práticas

- Defina um spending limit mensal no console da Anthropic (ex: $20) para evitar surpresas
- A IA mostra um aviso permanente lembrando o usuário de revisar todos os campos antes de salvar
- Documentos são enviados para a Anthropic (API externa). Não use com documentos sigilosos sem avaliar a política de privacidade.

---

## 🚀 Produção (deploy em VPS)

### Pré-requisitos no servidor
- Ubuntu 22.04+ com Docker e Docker Compose plugin
- Domínio apontando para o IP do servidor (para SSL)

### 1. Clonar e configurar
```bash
git clone https://github.com/SEU-USUARIO/theobras.git
cd theobras
cp .env.production.example .env
nano .env   # edite DATABASE_URL, JWT_SECRET, CORS_ORIGIN, ANTHROPIC_API_KEY
```

### 2. Build e subida
```bash
docker compose -f docker-compose.prod.yml up -d --build
```

### 3. Migrations e seed inicial
```bash
docker compose -f docker-compose.prod.yml exec server npx prisma migrate deploy
docker compose -f docker-compose.prod.yml exec server npx prisma db seed
```

### 4. Certificado SSL (Let's Encrypt)
```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d theobras.teresina.pi.gov.br
```

### 5. Verificar
```bash
docker compose -f docker-compose.prod.yml ps
curl https://theobras.teresina.pi.gov.br
```

---

## 📦 Atualizações em produção

Use o script automatizado:
```bash
bash ./deploy.sh
```

Ele faz `git pull`, rebuild das imagens, migrations e sobe os containers.

---

## 🤖 CI/CD (GitHub Actions)

O arquivo [.github/workflows/deploy.yml](.github/workflows/deploy.yml) faz deploy automático a cada push em `main`.

Configure os secrets do repositório:
- `DEPLOY_HOST` — IP ou domínio do servidor
- `DEPLOY_USER` — usuário SSH
- `DEPLOY_SSH_KEY` — chave privada SSH (conteúdo, não o arquivo)
- `DEPLOY_PORT` (opcional, default 22)
- `DEPLOY_PATH` (opcional, default `~/theobras`)

---

## 🔐 Variáveis de ambiente

### Desenvolvimento — `server/.env`

| Variável | Obrigatória | Exemplo / Descrição |
|---|---|---|
| `DATABASE_URL` | ✅ | `postgresql://postgres:postgres@localhost:5432/theobras` |
| `JWT_SECRET` | ✅ | Qualquer string em dev. Em prod, use `openssl rand -base64 48` |
| `PORT` | ❌ | Default `3001` |
| `UPLOAD_DIR` | ❌ | Default `uploads` |
| `ANTHROPIC_API_KEY` | ❌ | Se omitida, a extração por IA fica desabilitada (retorna 503) |
| `CORS_ORIGIN` | ❌ | Em dev aceita `localhost:5173` por padrão. CSV de origins em prod. |

### Produção — `.env` (raiz, usado pelo compose)

| Variável | Descrição |
|---|---|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Credenciais do Postgres |
| `DATABASE_URL` | String de conexão apontando para o serviço `db` |
| `JWT_SECRET` | String aleatória longa |
| `CORS_ORIGIN` | Domínios permitidos, separados por vírgula |
| `NODE_ENV` | `production` |
| `UPLOAD_DIR` | `/app/uploads` |
| `ANTHROPIC_API_KEY` | (opcional) Para a extração por IA |

### Frontend — build-time

| Variável | Descrição |
|---|---|
| `VITE_API_URL` | URL base da API. Em prod o compose passa `/api` (relativo, via nginx). |
| `VITE_UPLOADS_HOST` | Opcional. Se vazio em prod, usa o mesmo host via `/uploads/*`. |

---

## 🧰 Comandos úteis

Resetar banco (dev):
```bash
docker compose down -v
docker compose up -d
cd server && npx prisma migrate dev && npx prisma db seed
```

Logs em produção:
```bash
docker compose -f docker-compose.prod.yml logs -f server
docker compose -f docker-compose.prod.yml logs -f nginx
```

Entrar no container do server:
```bash
docker compose -f docker-compose.prod.yml exec server sh
```

Backup do Postgres:
```bash
docker compose -f docker-compose.prod.yml exec db \
  pg_dump -U theobras theobras > backup-$(date +%F).sql
```

---

## 📂 Estrutura do projeto

```
theobras/
├── client/                    # Frontend React + Vite
│   ├── src/
│   │   ├── components/
│   │   │   ├── obras/         # AnexosSection, AditivosSection, MedicoesTab,
│   │   │   │                  # LocationPicker, ExtracaoIA
│   │   │   └── diario/
│   │   ├── contexts/          # Auth, Toast, Confirm
│   │   ├── pages/             # Dashboard, Obras, Manutenção, Projetos,
│   │   │                      # Relatórios, Mapa, Público, Admin
│   │   └── services/          # api.ts, publicApi.ts
│   ├── Dockerfile
│   └── nginx.conf             # nginx interno do container
├── server/
│   ├── src/
│   │   ├── routes/            # auth, users, obras, obrasIA, aditivos,
│   │   │                      # medicoes, anexos, diario, manutencao,
│   │   │                      # projetos, relatorios, publico, stats
│   │   ├── middlewares/
│   │   └── lib/
│   ├── prisma/
│   │   ├── schema.prisma      # 10 models, 11 enums
│   │   └── migrations/
│   └── Dockerfile
├── nginx/nginx.conf           # reverse proxy (prod)
├── docker-compose.yml         # dev (apenas DB)
├── docker-compose.prod.yml    # prod (db + server + client + nginx)
├── deploy.sh
└── .env.production.example
```

---

## 📚 Documentação adicional

- **[TheObras_Guia_Prompts_ClaudeCode.md](TheObras_Guia_Prompts_ClaudeCode.md)** — guia original com os 14 prompts sequenciais usados para gerar o projeto, seguido de uma seção "Customizações posteriores" com os ajustes que vieram depois.
