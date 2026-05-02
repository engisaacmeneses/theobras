═══════════════════════════════════════════════════════════════
  THEOBRAS — GUIA COMPLETO DE PROMPTS PARA CLAUDE CODE
  Sistema de Gestão de Obras, Manutenção e Projetos
  SDU Sul — Prefeitura Municipal de Teresina
═══════════════════════════════════════════════════════════════

COMO USAR ESTE ARQUIVO:
────────────────────────
1. Siga a ordem numérica (Prompt 01, depois 02, depois 03...)
2. Envie UM prompt de cada vez no Claude Code
3. ESPERE o Claude Code terminar completamente antes de enviar o próximo
4. Quando ele pedir permissão para executar um comando, aperte 'y' e Enter
5. Se der erro, peça ao Claude Code para corrigir antes de seguir adiante
6. Os blocos marcados com [TERMINAL] devem ser digitados no terminal normal
   (fora do Claude Code)
7. Os blocos marcados com [PROMPT] devem ser colados dentro do Claude Code


═══════════════════════════════════════════════════════════════
  ETAPA 0 — PREPARAÇÃO (fazer ANTES de abrir o Claude Code)
═══════════════════════════════════════════════════════════════

Certifique-se de ter instalado:
  ✓ Claude Code (ver instruções abaixo)
  ✓ Docker Desktop (docker.com/products/docker-desktop)
  ✓ Git (git-scm.com)
  ✓ Node.js 18+ (nodejs.org) — só se for usar npm para instalar o Claude Code

── Instalar o Claude Code ──

[TERMINAL] No Mac/Linux:

curl -fsSL https://claude.ai/install.sh | bash

[TERMINAL] No Windows (PowerShell como Administrador):

irm https://claude.ai/install.ps1 | iex

[TERMINAL] Verificar se instalou:

claude --version

── Criar a pasta do projeto ──

[TERMINAL] Execute estes 3 comandos, um por vez:

mkdir theobras
cd theobras
git init

── Abrir o Claude Code dentro da pasta ──

[TERMINAL] Execute:

claude

Agora você está dentro do Claude Code. A partir daqui, cole
os prompts abaixo UM DE CADA VEZ.


═══════════════════════════════════════════════════════════════
  PROMPT 01 — ESTRUTURA DO PROJETO
═══════════════════════════════════════════════════════════════

Quando colar: PRIMEIRO prompt após abrir o Claude Code.
O que faz: Cria todas as pastas, arquivos de configuração e
instala as dependências do projeto.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie a estrutura completa de um projeto fullstack chamado TheObras com:

BACKEND (pasta "server/"):
- Node.js com Express e TypeScript
- Prisma ORM para banco de dados PostgreSQL
- Dependências: express, prisma, @prisma/client, bcryptjs, jsonwebtoken, multer, cors, dotenv, exceljs, pdfkit
- Dependências de dev: typescript, @types/node, @types/express, @types/bcryptjs, @types/jsonwebtoken, @types/multer, @types/cors, tsx, nodemon
- Arquivo tsconfig.json configurado
- Estrutura de pastas: src/routes/, src/middlewares/, src/services/, src/lib/
- Arquivo src/index.ts com servidor Express básico rodando na porta 3001

FRONTEND (pasta "client/"):
- React 18 com TypeScript usando Vite como bundler
- Dependências: react-router-dom, axios, leaflet, react-leaflet, recharts, @tanstack/react-query, lucide-react, xlsx, file-saver, jspdf, jspdf-autotable, framer-motion, date-fns
- Tailwind CSS configurado com @tailwindcss/vite
- Estrutura de pastas: src/pages/, src/components/, src/services/, src/contexts/, src/hooks/, src/types/
- Arquivo src/App.tsx com React Router básico
- Cores do tema: navy #0F2B46, teal #0D8A72, laranja #F28C28

RAIZ DO PROJETO:
- docker-compose.yml com serviço PostgreSQL (postgis/postgis:16-3.4) na porta 5432, database "theobras"
- Arquivo .env.example com: DATABASE_URL, JWT_SECRET, PORT, UPLOAD_DIR
- Arquivo .gitignore completo (node_modules, .env, dist, uploads)
- README.md explicando como rodar o projeto passo a passo

Instale todas as dependências automaticamente (npm install em server/ e client/).

───────────────────────────────────────────
ESPERE o Claude Code terminar. Ele vai criar muitos arquivos
e rodar npm install. Isso pode levar alguns minutos.
Quando ele disser que terminou, siga para o Prompt 02.


═══════════════════════════════════════════════════════════════
  PROMPT 02 — BANCO DE DADOS (Prisma Schema)
═══════════════════════════════════════════════════════════════

Quando colar: Após o Prompt 01 ter terminado com sucesso.
O que faz: Cria todas as tabelas do banco de dados.

Antes deste prompt, o banco precisa estar rodando.
Se o Claude Code não subiu o Docker automaticamente, peça:

[PROMPT] (Opcional — só se o banco não estiver rodando):
───────────────────────────────────────────

Suba o banco de dados PostgreSQL com: docker compose up -d

───────────────────────────────────────────

Agora cole o prompt principal:

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie o schema completo do Prisma em server/prisma/schema.prisma com os seguintes modelos:

1. MODEL User:
   - id: String UUID gerado automaticamente
   - name: String (nome completo)
   - email: String único
   - password: String (hash bcrypt)
   - role: Enum Role (ADMIN, GESTOR, FISCAL, PUBLICO)
   - active: Boolean (default true)
   - createdAt: DateTime
   - updatedAt: DateTime

2. MODEL Obra:
   - id: String UUID
   - titulo: String
   - descricao: String opcional
   - tipo: Enum TipoObra (MOBILIDADE, INFRAESTRUTURA, EDIFICACAO, PAVIMENTACAO, SANEAMENTO)
   - status: Enum StatusObra (PLANEJADA, EM_LICITACAO, EM_ANDAMENTO, PARALISADA, CONCLUIDA, CANCELADA)
   - endereco: String opcional
   - bairro: String opcional
   - latitude: Float opcional
   - longitude: Float opcional
   - valor: Decimal opcional
   - percentualExecutado: Float (default 0)
   - dataInicio: DateTime opcional
   - previsaoFim: DateTime opcional
   - dataConclusao: DateTime opcional
   - responsavelId: String opcional (relação com User)
   - observacoes: String opcional
   - createdAt, updatedAt: DateTime
   - Relações: diarios (Diario[]), responsavel (User)

3. MODEL Manutencao:
   - id: String UUID
   - titulo: String
   - descricao: String opcional
   - tipo: Enum TipoManutencao (CORRETIVA, PREVENTIVA, URGENTE, EMERGENCIAL)
   - status: Enum StatusManutencao (PENDENTE, EM_ANDAMENTO, CONCLUIDA, CANCELADA)
   - prioridade: Enum Prioridade (BAIXA, MEDIA, ALTA, CRITICA)
   - endereco, bairro, latitude, longitude: opcionais
   - dataAbertura: DateTime
   - dataConclusao: DateTime opcional
   - responsavelId: String opcional
   - createdAt, updatedAt

4. MODEL Projeto:
   - id: String UUID
   - titulo: String
   - descricao: String opcional
   - fase: Enum FaseProjeto (ESTUDO_PRELIMINAR, PROJETO_BASICO, PROJETO_EXECUTIVO, ORCAMENTO, CRONOGRAMA, APROVADO)
   - status: Enum StatusProjeto (EM_ELABORACAO, EM_REVISAO, APROVADO, ARQUIVADO)
   - responsavelId: String opcional
   - valorEstimado: Decimal opcional
   - dataEntrega: DateTime opcional
   - createdAt, updatedAt

5. MODEL Diario:
   - id: String UUID
   - obraId: String (relação com Obra, obrigatório)
   - fiscalId: String (relação com User, obrigatório)
   - data: DateTime (default now)
   - descricao: String (texto longo)
   - atividades: String[] (array de strings)
   - fotos: String[] (array de URLs)
   - clima: String opcional (Ensolarado, Nublado, Chuvoso, etc)
   - observacoes: String opcional
   - createdAt: DateTime

Após criar o schema:
1. Rode: npx prisma migrate dev --name init
2. Rode: npx prisma generate
3. Crie um arquivo server/prisma/seed.ts que:
   - Cria um usuário admin com:
     nome: "Administrador SDU Sul"
     email: admin@sdusul.teresina.pi.gov.br
     senha: mudar@123 (hash com bcrypt)
     role: ADMIN
   - Cria 5 obras de exemplo (uma de cada tipo) com coordenadas reais de Teresina
   - Cria 3 manutenções de exemplo
   - Cria 2 projetos de exemplo
4. Configure o seed no package.json do server
5. Rode: npx prisma db seed

───────────────────────────────────────────
ESPERE terminar. O Claude Code vai criar o schema, rodar a
migration, gerar o client Prisma e popular o banco com dados
de exemplo. Se der erro de conexão com o banco, verifique se
o Docker está rodando.


═══════════════════════════════════════════════════════════════
  PROMPT 03 — SISTEMA DE AUTENTICAÇÃO (Login)
═══════════════════════════════════════════════════════════════

Quando colar: Após o banco de dados estar criado e populado.
O que faz: Cria todo o sistema de login, JWT e controle de acesso.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie o sistema completo de autenticação e controle de acesso:

BACKEND:
1. Arquivo server/src/lib/prisma.ts — instância singleton do Prisma Client
2. Arquivo server/src/middlewares/auth.ts com:
   - Função authenticate: verifica JWT do header Authorization (Bearer token)
   - Função authorize(roles: Role[]): verifica se o role do usuário está na lista permitida
   - Se token inválido ou expirado, retorna 401
   - Se role não autorizado, retorna 403
3. Arquivo server/src/routes/auth.ts com:
   - POST /api/auth/login — recebe {email, password}, valida com bcrypt.compareSync, retorna {token, user: {id, name, email, role}}
   - O token JWT deve conter: {id, role} e expirar em 8 horas
   - JWT_SECRET vem do process.env
4. Arquivo server/src/routes/users.ts com:
   - GET /api/users — só ADMIN — lista todos os usuários (sem campo password)
   - POST /api/users — só ADMIN — cria novo usuário (hasheia a senha com bcrypt)
   - PUT /api/users/:id — só ADMIN — atualiza dados do usuário
   - PATCH /api/users/:id/toggle — só ADMIN — ativa/desativa usuário (soft delete)
   - PUT /api/users/:id/reset-password — só ADMIN — reseta senha
5. Registrar todas as rotas no server/src/index.ts com os middlewares corretos

FRONTEND:
6. Arquivo client/src/contexts/AuthContext.tsx com:
   - Estado: user, token, isAuthenticated, loading
   - Função login(email, password) que chama a API
   - Função logout() que limpa o estado e localStorage
   - Salvar token no localStorage para persistir sessão
   - Ao carregar, verificar se existe token salvo
7. Arquivo client/src/services/api.ts com:
   - Instância Axios com baseURL http://localhost:3001/api
   - Interceptor que adiciona o token JWT em todas as requisições
   - Interceptor que redireciona para /login se receber 401
8. Arquivo client/src/pages/Login.tsx com:
   - Formulário com campos email e senha
   - Visual profissional e moderno
   - Logo "TheObras" no topo com subtítulo "SDU Sul"
   - Cores do tema: navy, teal e laranja
   - Mensagem de erro se credenciais inválidas
   - Botão "Entrar" com loading spinner
   - Responsivo (funcionar no celular)
9. Componente client/src/components/ProtectedRoute.tsx que:
   - Verifica se o usuário está logado
   - Verifica se o role do usuário tem permissão
   - Se não, redireciona para /login
10. Atualizar App.tsx com as rotas protegidas e a rota /login pública

───────────────────────────────────────────
ESPERE terminar. Teste o login abrindo o navegador em
http://localhost:5173 e usando:
  Email: admin@sdusul.teresina.pi.gov.br
  Senha: mudar@123


═══════════════════════════════════════════════════════════════
  PROMPT 04 — LAYOUT PRINCIPAL (Menu, Header, Sidebar)
═══════════════════════════════════════════════════════════════

Quando colar: Após o login estar funcionando.
O que faz: Cria a estrutura visual com menu lateral e header.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie o layout principal da aplicação (após login):

1. Componente client/src/components/Layout.tsx com:
   - Header fixo no topo com:
     - Logo "TheObras" à esquerda
     - Nome do usuário logado e seu perfil (role) à direita
     - Botão de logout
     - Botão hamburguer para menu mobile
   - Sidebar (menu lateral) à esquerda com links:
     - Dashboard (ícone: BarChart3)
     - Mapa (ícone: Map)
     - Obras (ícone: Building2)
     - Manutenção (ícone: Wrench)
     - Projetos (ícone: FolderKanban)
     - Relatórios (ícone: FileText)
     - Usuários (ícone: Users) — visível apenas para ADMIN
   - Área de conteúdo principal à direita do sidebar
   - Sidebar colapsável no mobile (abre/fecha com hamburguer)
   - Link ativo destacado com cor teal
   - Visual moderno com cores: fundo sidebar navy #0F2B46,
     texto branco, link ativo com fundo teal #0D8A72

2. Ícones do lucide-react

3. Wrape todas as rotas protegidas com este Layout no App.tsx

4. O layout deve ser responsivo:
   - Desktop: sidebar fixo visível + conteúdo
   - Mobile: sidebar escondido, abre como drawer ao clicar

───────────────────────────────────────────
ESPERE terminar. Após login, você deve ver o menu lateral
com todos os links.


═══════════════════════════════════════════════════════════════
  PROMPT 05 — DASHBOARD INFOGRÁFICO PREMIUM
═══════════════════════════════════════════════════════════════

Quando colar: Após o layout estar funcionando.
O que faz: Cria a página inicial com visual premium, KPIs e gráficos.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie a página Dashboard (client/src/pages/Dashboard.tsx) como um INFOGRÁFICO PREMIUM:

BACKEND — Rotas de estatísticas:
1. GET /api/stats/dashboard — retorna:
   - totalObras, totalObrasPorTipo, totalObrasPorStatus
   - valorTotalInvestido, taxaExecucaoMedia
   - totalManutencoes, manutencoesPorTipo, manutencoesPendentes
   - totalProjetos, projetosPorFase
   - evolucaoMensal (últimos 12 meses: obras iniciadas por mês)
2. Aceitar query params para filtros: tipo, status, dataInicio, dataFim

FRONTEND — Página Dashboard:
3. Barra de FILTROS no topo com:
   - Select "Tipo de Obra" (Todos, Mobilidade, Infraestrutura, etc)
   - Select "Status" (Todos, Em Andamento, Concluída, etc)
   - DatePicker "Período" (data início e data fim)
   - Botão "Limpar Filtros"
   - Os filtros devem atualizar TODOS os dados da página em tempo real

4. Linha de KPIs (cards grandes) — estilo revista/infográfico:
   - Card 1: Número total de obras ativas (fonte 48px bold, cor navy)
   - Card 2: "R$ XX.XXX.XXX" valor total (fonte 40px, cor teal)
   - Card 3: "XX%" taxa de execução (fonte 48px, com barra de progresso circular)
   - Card 4: Manutenções urgentes (fonte 48px, cor vermelha se > 0)
   - Cada card com ícone, micro-descrição e sombra sutil
   - Animação de entrada com framer-motion (fade up + counter)

5. Seção de gráficos (2 colunas no desktop, 1 no mobile):
   - Gráfico de BARRAS: obras por tipo (Recharts BarChart)
   - Gráfico de PIZZA/DONUT: obras por status (Recharts PieChart)
   - Gráfico de LINHA: evolução mensal (Recharts LineChart)
   - Gráfico de BARRAS HORIZONTAIS: manutenções por prioridade

6. VISUAL obrigatório:
   - NÃO deve parecer um dashboard genérico de template
   - Hierarquia visual FORTE: números enormes, labels pequenos
   - Narrativa visual sofisticada como infográfico de revista
   - Cores: navy #0F2B46, teal #0D8A72, laranja #F28C28, cinza #6B7B8D
   - Fundo dos cards: branco com sombra
   - Fundo da página: #F0F4F7 (cinza muito claro)
   - Cantos arredondados nos cards (rounded-xl)
   - Espaçamento generoso entre elementos

───────────────────────────────────────────
ESPERE terminar. A página inicial após login deve mostrar
os KPIs, gráficos e filtros com os dados de exemplo do seed.


═══════════════════════════════════════════════════════════════
  PROMPT 06 — MAPA INTERATIVO
═══════════════════════════════════════════════════════════════

Quando colar: Após o dashboard estar funcionando.
O que faz: Cria a página com mapa mostrando obras geolocalizadas.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie a página de Mapa Interativo (client/src/pages/MapaObras.tsx):

BACKEND:
1. GET /api/obras/mapa — retorna lista de obras com: id, titulo, tipo, status, latitude, longitude, valor, percentualExecutado (somente obras com coordenadas)

FRONTEND:
2. Mapa fullscreen usando react-leaflet (MapContainer, TileLayer, Marker, Popup)
3. Centralizado em Teresina: latitude -5.0892, longitude -42.8019, zoom 13

4. Controle de camadas (LayersControl) com pelo menos 3 opções:
   - "Mapa de Ruas" — OpenStreetMap: https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png
   - "Satélite" — ArcGIS: https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}
   - "Topográfico" — OpenTopoMap: https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png
   O usuário troca entre elas clicando no controle no canto superior direito.

5. Marcadores (Markers) para cada obra:
   - Ícones coloridos diferentes por tipo de obra (usar L.divIcon com cores)
   - Ao clicar no marcador, abre Popup com:
     - Título da obra (bold)
     - Tipo e Status
     - Valor formatado em R$
     - Barra de progresso com percentual executado
     - Botão/Link "Ver detalhes →" que navega para /obras/{id}
   - O popup deve ter visual bonito (não o default feio do Leaflet)

6. Painel de filtros flutuante sobre o mapa:
   - Filtrar por tipo de obra (checkboxes)
   - Filtrar por status
   - Os marcadores somem/aparecem conforme o filtro
   - Painel colapsável para não atrapalhar o mapa

7. Cluster de marcadores (react-leaflet-cluster ou markercluster):
   - Quando zoom está baixo e muitos pins estão próximos, agrupar em cluster
   - Cluster mostra número de obras agrupadas
   - Ao clicar no cluster, zoom aproxima para revelar os pins individuais

8. Importar o CSS do Leaflet no projeto:
   - import 'leaflet/dist/leaflet.css'
   - Corrigir o bug dos ícones padrão do Leaflet no Vite (icon-default fix)

9. Mapa responsivo — funciona bem no celular com gestos de pinch-to-zoom

───────────────────────────────────────────
ESPERE terminar. A página Mapa deve mostrar os pins das obras
de exemplo com popups clicáveis e controle de camadas.


═══════════════════════════════════════════════════════════════
  PROMPT 07 — CRUD DE OBRAS + IMPORTAÇÃO DE PLANILHA
═══════════════════════════════════════════════════════════════

Quando colar: Após o mapa estar funcionando.
O que faz: Cria as páginas de listar, cadastrar, editar obras
e a funcionalidade de importar planilha.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie o módulo completo de OBRAS:

BACKEND:
1. Arquivo server/src/routes/obras.ts com:
   - GET /api/obras — lista com paginação, busca por título e filtros (tipo, status)
   - GET /api/obras/:id — detalhes completos de uma obra
   - POST /api/obras — criar obra (ADMIN, GESTOR)
   - PUT /api/obras/:id — editar obra (ADMIN, GESTOR)
   - DELETE /api/obras/:id — excluir obra (ADMIN)
   - POST /api/obras/import — importar de planilha XLSX/CSV (ADMIN, GESTOR):
     - Recebe arquivo via multer
     - Lê com ExcelJS (xlsx) ou parse CSV
     - Valida campos obrigatórios (titulo e tipo)
     - Retorna preview dos dados para confirmação
   - POST /api/obras/import/confirm — confirma a importação após preview
   - GET /api/obras/template — baixa planilha .xlsx modelo com cabeçalhos corretos

FRONTEND:
2. Página client/src/pages/obras/ObrasList.tsx:
   - Tabela com colunas: Título, Tipo, Status, Valor, Progresso, Ações
   - Campo de busca por título
   - Filtros: tipo e status (selects)
   - Paginação (10 por página)
   - Botão "+ Nova Obra" (visível para ADMIN e GESTOR)
   - Botão "Importar Planilha" (visível para ADMIN e GESTOR)
   - Botão "Baixar Modelo" que baixa o template xlsx
   - Badges coloridas para tipo e status
   - Botões de ação em cada linha: Ver, Editar, Excluir

3. Página client/src/pages/obras/ObraForm.tsx:
   - Formulário com todos os campos da Obra
   - Select para tipo e status
   - Inputs de data para início e previsão
   - Input de valor em R$ com máscara
   - Mini-mapa para selecionar latitude/longitude:
     - Ao clicar no mapa, preenche lat/lng automaticamente
     - Ou digitar manualmente
   - Botão Salvar e Cancelar
   - Funciona para criar E editar (se receber ID, carrega dados)

4. Página client/src/pages/obras/ObraDetails.tsx:
   - Todas as informações da obra
   - Mapa com pin da localização
   - Barra de progresso visual
   - Informações organizadas em cards
   - Abas: "Informações", "Diário de Obras" (a ser implementado no próximo prompt)
   - Botões: Editar, Voltar

5. Modal de importação client/src/components/ImportModal.tsx:
   - Drag & drop ou clique para selecionar arquivo
   - Aceita .xlsx, .xls e .csv
   - Após upload, mostra tabela de preview com primeiras 10 linhas
   - Indicação de erros (campos faltando em vermelho)
   - Contagem: "X registros válidos de Y total"
   - Botão "Confirmar Importação" e "Cancelar"
   - Loading durante importação
   - Mensagem de sucesso com contagem importada

───────────────────────────────────────────
ESPERE terminar. Teste: lista de obras, criar nova, editar,
e importar uma planilha de teste.


═══════════════════════════════════════════════════════════════
  PROMPT 08 — MÓDULOS DE MANUTENÇÃO E PROJETOS
═══════════════════════════════════════════════════════════════

Quando colar: Após o módulo de Obras estar funcionando.
O que faz: Cria os módulos de Manutenção e Projetos com a mesma
estrutura de Obras, adaptando os campos.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie os módulos de MANUTENÇÃO e PROJETOS seguindo a mesma estrutura do módulo de Obras:

MÓDULO MANUTENÇÃO:
1. Backend server/src/routes/manutencao.ts — CRUD completo com:
   - GET /api/manutencoes (lista com paginação, busca, filtros por tipo/status/prioridade)
   - GET /api/manutencoes/:id
   - POST /api/manutencoes (ADMIN, GESTOR)
   - PUT /api/manutencoes/:id (ADMIN, GESTOR)
   - DELETE /api/manutencoes/:id (ADMIN)
   - POST /api/manutencoes/import (importar planilha)
   - GET /api/manutencoes/template (baixar modelo)
2. Frontend:
   - ManutencaoList.tsx — tabela com colunas: Título, Tipo, Prioridade, Status, Data Abertura, Ações
   - ManutencaoForm.tsx — formulário adaptado (tipo, prioridade, etc)
   - ManutencaoDetails.tsx — página de detalhes
   - Badges de prioridade com cores: BAIXA=cinza, MEDIA=amarelo, ALTA=laranja, CRITICA=vermelho
   - Tipos: Corretiva, Preventiva, Urgente (prazo 24-72h), Emergencial (prazo imediato)

MÓDULO PROJETOS:
3. Backend server/src/routes/projetos.ts — CRUD completo com:
   - GET /api/projetos (lista com paginação, busca, filtros por fase/status)
   - GET /api/projetos/:id
   - POST /api/projetos (ADMIN, GESTOR)
   - PUT /api/projetos/:id (ADMIN, GESTOR)
   - DELETE /api/projetos/:id (ADMIN)
   - POST /api/projetos/import (importar planilha)
   - GET /api/projetos/template (baixar modelo)
4. Frontend:
   - ProjetosList.tsx — tabela com colunas: Título, Fase, Status, Valor Estimado, Entrega, Ações
   - ProjetoForm.tsx — formulário adaptado (fase, valor estimado, data entrega)
   - ProjetoDetails.tsx — página de detalhes com timeline das fases
   - Fases: Estudo Preliminar → Projeto Básico → Projeto Executivo → Orçamento → Cronograma → Aprovado

5. Registrar todas as novas rotas no server/src/index.ts
6. Adicionar as rotas no App.tsx com as páginas dentro do Layout
7. As importações de planilha devem seguir o mesmo padrão do módulo Obras (modal com preview)

───────────────────────────────────────────
ESPERE terminar. Agora você deve ter 3 módulos funcionando:
Obras, Manutenção e Projetos — cada um com lista, CRUD e importação.


═══════════════════════════════════════════════════════════════
  PROMPT 09 — DIÁRIO DE OBRAS
═══════════════════════════════════════════════════════════════

Quando colar: Após os 3 módulos estarem funcionando.
O que faz: Cria o Diário de Obras dentro da página de detalhes
de cada obra, com upload de fotos e timeline.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie o módulo Diário de Obras DENTRO da página de detalhes de cada obra:

BACKEND:
1. Arquivo server/src/routes/diario.ts com:
   - GET /api/obras/:obraId/diario — lista todos os registros do diário dessa obra, ordenados por data DESC, incluindo dados do fiscal (name, email). Aceita query: ?dataInicio=&dataFim=&busca=
   - POST /api/obras/:obraId/diario — criar registro (FISCAL, GESTOR, ADMIN):
     - Recebe via multipart/form-data (multer)
     - Campos: descricao, clima, atividades (JSON string array), observacoes
     - Até 10 fotos (campo "fotos", array de arquivos)
     - Salvar fotos em pasta uploads/diario/{obraId}/ com nome único
     - Comprimir imagens com sharp antes de salvar (max 1200px largura, quality 80)
   - GET /api/obras/:obraId/diario/:id — detalhes de um registro
   - DELETE /api/obras/:obraId/diario/:id — excluir registro (ADMIN)
   - Instalar sharp: npm install sharp @types/sharp

2. Rota estática para servir uploads: app.use('/uploads', express.static('uploads'))

FRONTEND:
3. Na página ObraDetails.tsx, adicionar aba "Diário de Obras" com:

4. Componente DiarioTimeline.tsx — timeline cronológica:
   - Cada registro como "card" na timeline com:
     - Data (formatada: "Segunda, 14/04/2026")
     - Nome do fiscal que registrou
     - Ícone do clima (sol, nuvem, chuva, etc — usar lucide-react)
     - Descrição do dia
     - Lista de atividades realizadas (com checkmarks)
     - Galeria de fotos em grid (thumbnails clicáveis)
     - Ao clicar numa foto, abrir em modal fullscreen (lightbox)
   - Visual de timeline com linha vertical conectando os registros
   - Filtros: busca por texto e seletor de período (data início/fim)
   - Paginação ou scroll infinito

5. Componente DiarioForm.tsx — formulário de novo registro:
   - Campo data (preenchido com hoje, editável)
   - Textarea "Descrição das atividades do dia"
   - Select "Clima": Ensolarado, Parcialmente Nublado, Nublado, Chuvoso, Tempestade
   - Campo dinâmico "Atividades realizadas":
     - Input + botão "Adicionar"
     - Lista das atividades adicionadas com botão "X" para remover
   - Upload de fotos:
     - Botão "Adicionar Fotos" (aceita múltiplos arquivos)
     - Preview das fotos selecionadas antes do envio
     - Botão "X" em cada preview para remover
     - Limite de 10 fotos por registro
   - Textarea "Observações" (opcional)
   - Botão "Salvar Registro" com loading
   - Acessível apenas para FISCAL, GESTOR e ADMIN

6. O formulário deve ser responsivo e funcionar bem no celular
   (o fiscal vai usar em campo com o celular)

───────────────────────────────────────────
ESPERE terminar. Teste: acesse uma obra, vá na aba Diário,
crie um registro com fotos e veja na timeline.


═══════════════════════════════════════════════════════════════
  PROMPT 10 — RELATÓRIOS E EXPORTAÇÃO
═══════════════════════════════════════════════════════════════

Quando colar: Após o Diário de Obras estar funcionando.
O que faz: Cria a página de relatórios com exportação PDF e Excel.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie o módulo de Relatórios com exportação em PDF e XLSX:

BACKEND:
1. Arquivo server/src/routes/relatorios.ts com:

   a) GET /api/relatorios/obras/pdf — gera relatório PDF de obras:
      - Aceita query: tipo, status, dataInicio, dataFim
      - Usar pdfkit para gerar o PDF:
        - Cabeçalho: "PREFEITURA MUNICIPAL DE TERESINA" + "SDU Sul - Superintendência de Desenvolvimento Urbano Sul" + "Relatório de Obras"
        - Data de geração
        - Filtros aplicados
        - Tabela com: Título, Tipo, Status, Valor, Progresso, Responsável
        - Rodapé com totais: quantidade de obras, valor total
        - Rodapé da página com número da página
      - Content-Type: application/pdf
      - Content-Disposition: attachment; filename="relatorio-obras.pdf"

   b) GET /api/relatorios/obras/xlsx — gera relatório Excel:
      - Mesmos filtros do PDF
      - Usar ExcelJS:
        - Aba "Obras" com cabeçalho estilizado (fundo navy, texto branco, bold)
        - Colunas auto-dimensionadas
        - Formatação de valor em R$ (número com 2 decimais)
        - Linha de totais no final
        - Aba "Resumo" com totais por tipo e status

   c) GET /api/relatorios/diario/:obraId/pdf — relatório do diário de uma obra:
      - Capa: nome da obra, período, total de registros
      - Para cada registro: data, fiscal, clima, descrição, atividades
      - Incluir fotos em miniatura (thumbnails) no PDF
      - Quebra de página entre registros se necessário

   d) GET /api/relatorios/manutencoes/pdf — relatório de manutenções
   e) GET /api/relatorios/manutencoes/xlsx — Excel de manutenções

FRONTEND:
2. Página client/src/pages/Relatorios.tsx com:
   - Seção "Relatório de Obras":
     - Filtros: tipo, status, período
     - Botão "Visualizar" que mostra tabela na tela
     - Botão "Exportar PDF" (ícone PDF vermelho)
     - Botão "Exportar Excel" (ícone Excel verde)
   - Seção "Relatório de Diário de Obra":
     - Select para escolher a obra
     - Botão "Gerar PDF do Diário"
   - Seção "Relatório de Manutenções":
     - Filtros: tipo, prioridade, status
     - Botões PDF e Excel
   - Ao clicar nos botões, baixar o arquivo automaticamente
   - Loading spinner durante geração do relatório
   - Visual consistente com o resto do sistema

───────────────────────────────────────────
ESPERE terminar. Teste: vá em Relatórios, aplique filtros e
clique em "Exportar PDF" e "Exportar Excel" para baixar os arquivos.


═══════════════════════════════════════════════════════════════
  PROMPT 11 — ACESSO PÚBLICO (somente leitura)
═══════════════════════════════════════════════════════════════

Quando colar: Após os relatórios estarem funcionando.
O que faz: Cria uma área separada para o público acompanhar obras
sem precisar fazer login.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie a área de acesso público RESTRITO (somente visualização, sem login):

BACKEND:
1. Arquivo server/src/routes/publico.ts com rotas SEM autenticação:
   - GET /api/publico/stats — retorna: totalObras, obrasPorTipo, obrasPorStatus (números resumidos)
   - GET /api/publico/obras — lista obras: id, titulo, tipo, status, endereco, bairro, latitude, longitude, percentualExecutado (sem dados sensíveis como valor)
   - GET /api/publico/obras/:id — detalhes básicos de uma obra (sem diário completo, sem valor)
   Todas essas rotas NÃO requerem JWT.
2. Registrar no index.ts SEM middleware de autenticação

FRONTEND:
3. Página client/src/pages/publico/PublicoHome.tsx:
   - Header institucional:
     - Logo/texto "TheObras — Acompanhamento de Obras"
     - Subtítulo "SDU Sul — Prefeitura Municipal de Teresina"
   - Dashboard resumido com KPIs (total obras, por status)
   - Mapa com localização das obras (reutilizar componente de mapa)
   - Lista de obras com status atual em cards
   - Cada card com botão "Ver detalhes"
   - Visual limpo, institucional, cores da PMT
   - Footer: "Prefeitura Municipal de Teresina — SDU Sul" + endereço + telefone

4. Página client/src/pages/publico/PublicoObraDetails.tsx:
   - Informações básicas da obra (sem valor, sem diário completo)
   - Mapa com localização
   - Status e progresso
   - Botão "Voltar"

5. Rotas no App.tsx:
   - /publico — PublicoHome (SEM Layout, SEM proteção)
   - /publico/obras/:id — PublicoObraDetails (SEM Layout, SEM proteção)
   Essas páginas têm layout próprio (sem sidebar, sem login)

6. Na tela de login, adicionar link: "Acompanhamento público de obras →"
   que leva para /publico

───────────────────────────────────────────
ESPERE terminar. Teste: acesse http://localhost:5173/publico
sem fazer login. Deve mostrar o painel público com obras.


═══════════════════════════════════════════════════════════════
  PROMPT 12 — GESTÃO DE USUÁRIOS (Painel Admin)
═══════════════════════════════════════════════════════════════

Quando colar: Após o acesso público estar funcionando.
O que faz: Cria a página de administração de usuários.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Crie a página de Gestão de Usuários acessível apenas por ADMIN:

FRONTEND:
1. Página client/src/pages/admin/UserManagement.tsx com:
   - Tabela de usuários: Nome, Email, Perfil (role), Status (ativo/inativo), Ações
   - Campo de busca por nome ou email
   - Filtro por perfil (ADMIN, GESTOR, FISCAL, PUBLICO)
   - Badge de status: verde para ativo, vermelho para inativo
   - Botão "+ Novo Usuário" que abre modal de criação

2. Modal CreateUserModal.tsx com formulário:
   - Nome completo (obrigatório)
   - Email (obrigatório, validar formato)
   - Senha temporária (obrigatório, mínimo 6 caracteres)
   - Perfil: select com ADMIN, GESTOR, FISCAL, PUBLICO
   - Botão "Criar Usuário" com loading
   - Validação de email duplicado (mostrar erro se já existe)

3. Modal EditUserModal.tsx com:
   - Campos: nome, email, perfil (editáveis)
   - Campo de nova senha (opcional — só preenche se quiser resetar)
   - Botão "Salvar Alterações"

4. Botão "Desativar" em cada linha:
   - Abre confirmação: "Tem certeza que deseja desativar este usuário?"
   - Se confirmado, chama PATCH /api/users/:id/toggle
   - O usuário desativado fica com badge vermelha e não consegue mais logar
   - Pode ser reativado clicando novamente

5. Rota /admin/usuarios no App.tsx protegida para role ADMIN
   Se um não-admin tentar acessar, redirecionar para /dashboard com toast de erro

6. Adicionar link no sidebar apenas para ADMIN

───────────────────────────────────────────
ESPERE terminar. Teste: logado como admin, acesse Usuários no menu.
Crie um novo usuário com perfil FISCAL e teste o login com ele.


═══════════════════════════════════════════════════════════════
  PROMPT 13 — AJUSTES FINAIS E POLIMENTO
═══════════════════════════════════════════════════════════════

Quando colar: Após todos os módulos estarem funcionando.
O que faz: Ajustes de UX, tratamento de erros e responsividade.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Faça os seguintes ajustes finais em todo o projeto TheObras:

1. TRATAMENTO DE ERROS:
   - Toast/notificação de sucesso ao criar, editar e excluir (usar um componente Toast simples)
   - Toast de erro quando algo falha (ex: "Erro ao salvar obra")
   - Páginas 404 (rota não encontrada) com visual bonito e botão "Voltar ao Dashboard"
   - Loading spinner/skeleton em todas as páginas durante carregamento de dados

2. RESPONSIVIDADE:
   - Verificar que todas as tabelas ficam OK no mobile (scroll horizontal se necessário)
   - Formulários em coluna única no mobile
   - Cards em grid responsivo (1 coluna mobile, 2 tablet, 3-4 desktop)
   - Dashboard KPIs: 2 por linha no mobile, 4 no desktop
   - Mapa: 100% da largura no mobile

3. CONFIRMAÇÃO DE EXCLUSÃO:
   - Em todos os botões de excluir, abrir modal de confirmação
   - Texto: "Tem certeza que deseja excluir [título]? Esta ação não pode ser desfeita."
   - Botões: "Cancelar" (cinza) e "Excluir" (vermelho)

4. CORS:
   - Configurar CORS no servidor Express para aceitar requisições de http://localhost:5173 em dev
   - Configurar para aceitar o domínio de produção também

5. VALIDAÇÕES:
   - Todos os formulários devem validar campos obrigatórios antes de enviar
   - Mostrar mensagens de erro abaixo dos campos inválidos em vermelho
   - Email: validar formato
   - Valor: aceitar apenas números positivos
   - Datas: data fim não pode ser antes da data início

6. SEGURANÇA:
   - Senhas: mínimo 6 caracteres
   - Rate limit no login (máximo 5 tentativas por minuto por IP)
   - Sanitizar inputs para prevenir XSS
   - Não retornar campo password em nenhuma resposta da API

───────────────────────────────────────────
ESPERE terminar. Navegue por toda a aplicação testando cada
funcionalidade. Se encontrar bugs, descreva para o Claude Code corrigir.


═══════════════════════════════════════════════════════════════
  PROMPT 14 — PREPARAR PARA DEPLOY (Produção)
═══════════════════════════════════════════════════════════════

Quando colar: Após tudo estar testado e funcionando.
O que faz: Prepara o projeto para publicação na internet.

[PROMPT] Cole no Claude Code e aperte Enter:
───────────────────────────────────────────

Prepare o projeto TheObras para deploy em produção:

1. Criar server/Dockerfile:
   - Base: node:20-alpine
   - Instalar dependências de produção
   - Gerar Prisma Client
   - Compilar TypeScript
   - Expor porta 3001
   - CMD: node dist/index.js

2. Criar client/Dockerfile:
   - Stage 1 (build): node:20-alpine, npm run build
   - Stage 2 (serve): nginx:alpine, copiar build para /usr/share/nginx/html
   - Copiar nginx.conf customizado

3. Criar client/nginx.conf para SPA:
   - try_files $uri $uri/ /index.html (para React Router funcionar)
   - Gzip habilitado
   - Cache de assets estáticos

4. Criar docker-compose.prod.yml com:
   - Serviço db (postgis/postgis:16-3.4)
   - Serviço server (build: ./server)
   - Serviço client (build: ./client)
   - Serviço nginx como reverse proxy:
     - Porta 80 e 443
     - Proxy pass /api para server:3001
     - Servir frontend do client
     - Volumes para certificados SSL
   - Volume persistente para banco e uploads
   - Restart: always em todos os serviços

5. Criar arquivo .env.production.example com:
   - DATABASE_URL (PostgreSQL)
   - JWT_SECRET (gerar uma string aleatória forte)
   - NODE_ENV=production
   - UPLOAD_DIR=/app/uploads
   - CORS_ORIGIN=https://theobras.teresina.pi.gov.br

6. Criar script deploy.sh que automatiza:
   - Parar containers antigos
   - Puxar código atualizado (git pull)
   - Rebuild das imagens
   - Rodar migrations
   - Subir containers
   - Verificar se está rodando

7. Criar arquivo .github/workflows/deploy.yml (CI/CD básico):
   - Trigger: push na branch main
   - Steps: checkout, login no servidor via SSH, executar deploy.sh

8. Atualizar README.md com instruções completas de:
   - Como rodar em desenvolvimento
   - Como fazer deploy em produção
   - Variáveis de ambiente necessárias
   - Comandos úteis

───────────────────────────────────────────
ESPERE terminar. Agora o projeto está pronto para ser publicado.


═══════════════════════════════════════════════════════════════
  ETAPA FINAL — PUBLICAR NA INTERNET
═══════════════════════════════════════════════════════════════

Estes comandos são executados no TERMINAL do seu SERVIDOR
(após contratar um VPS e conectar via SSH):

[TERMINAL] Conectar ao servidor:

ssh usuario@ip-do-servidor

[TERMINAL] Instalar Docker no servidor (se ainda não tiver):

curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

[TERMINAL] Clonar o projeto:

git clone https://github.com/engisaacmeneses/theobras.git
cd theobras

[TERMINAL] Configurar variáveis de ambiente:

cp .env.production.example .env
nano .env
(edite DATABASE_URL, JWT_SECRET e CORS_ORIGIN com valores reais)

[TERMINAL] Subir em produção:

docker compose -f docker-compose.prod.yml up -d --build

[TERMINAL] Rodar migrations no servidor:

docker compose -f docker-compose.prod.yml exec server npx prisma migrate deploy

[TERMINAL] Popular com dados iniciais:

docker compose -f docker-compose.prod.yml exec server npx prisma db seed

[TERMINAL] Instalar certificado SSL (HTTPS gratuito):

sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d theobras.teresina.pi.gov.br

[TERMINAL] Verificar se está rodando:

docker compose -f docker-compose.prod.yml ps
curl https://theobras.teresina.pi.gov.br

Pronto! A aplicação está no ar!


═══════════════════════════════════════════════════════════════
  DICAS IMPORTANTES
═══════════════════════════════════════════════════════════════

• Se o Claude Code der erro, NÃO pule para o próximo prompt.
  Diga a ele: "Corrija o erro anterior" ou cole a mensagem de erro.

• Para ver os arquivos criados, abra a pasta no VS Code:
  code .  (executar no terminal, dentro da pasta theobras)

• Para reiniciar o banco de dados do zero:
  docker compose down -v
  docker compose up -d
  cd server && npx prisma migrate dev && npx prisma db seed

• Para salvar seu progresso com Git:
  git add .
  git commit -m "Descrição do que foi feito"

• Se o Claude Code travar, feche com Ctrl+C e abra novamente:
  claude

• Cada prompt pode levar de 2 a 15 minutos dependendo
  da complexidade. Seja paciente!

═══════════════════════════════════════════════════════════════
  FIM DO GUIA ORIGINAL (14 prompts)
  Desenvolvido por Isaac Meneses — COS/SDU Sul — PMT
═══════════════════════════════════════════════════════════════


═══════════════════════════════════════════════════════════════
  CUSTOMIZAÇÕES POSTERIORES (ajustes após os 14 prompts)
═══════════════════════════════════════════════════════════════

Esta seção documenta todas as personalizações feitas depois do
guia original. Serve de histórico para retomar o trabalho em
sessões futuras com o Claude Code.


───────────────────────────────────────────────────────────────
  AJUSTE 01 — EXPANSÃO DO MÓDULO OBRAS
───────────────────────────────────────────────────────────────

Objetivo: transformar Obras num cadastro completo com dados de
licitação, contrato, financeiro, medições e anexos.

Schema Prisma (migration: obras_expansao_licitacao_contrato_financeiro_medicoes):
  • Obra ganhou ~25 campos novos:
    - Licitação: processoSei, tipoLicitacao, dataBaseLicitacao,
      dataHomologacao, modalidadeObservacoes, 3 colocadas + valores
    - Contrato: numeroContrato, categoriaContrato, objetoContrato,
      dataAssinatura, vigenciaContrato, statusContrato, fiscal,
      gestor, licença ambiental (4 campos)
    - Financeiro: valorContratado, valorAditivo, valorSupressao,
      valorEmpenhado, fonteRecursosCodigo/Descricao,
      valorContrapartida, fonteContrapartida
  • 3 models novos:
    - Aditivo (tipo enum: ADITIVO_PRAZO/VALOR/MISTO, REAJUSTE,
      REEQUILIBRIO, APOSTILAMENTO)
    - Medicao (unique em obraId+mes+ano; valorProjetado vs
      valorMedido)
    - Anexo (categoria: LICITACAO, CONTRATO, ADITIVO, MEDICAO, GERAL)
  • 5 enums novos

Backend:
  • server/src/routes/obras.ts — sanitizeObraPayload() trata
    datas/enums vazios, retorna _calculados.totalMedido
  • server/src/routes/aditivos.ts (CRUD aninhado)
  • server/src/routes/medicoes.ts (upsert por mes/ano)
  • server/src/routes/anexos.ts (upload multer, 25MB, salva em
    uploads/obras/{id}/{categoria}/)

Frontend:
  • client/src/components/obras/LocationPicker.tsx — busca via
    Nominatim (debounce 500ms, foco em Teresina), GPS via
    navigator.geolocation, clique no mapa
  • client/src/components/obras/AnexosSection.tsx — drag&drop
    multi-arquivo, ícones por MIME, download, delete
  • client/src/components/obras/AditivosSection.tsx — formulário
    inline + lista expansível com anexos por aditivo
  • client/src/components/obras/MedicoesTab.tsx — tabela mensal
    editável + gráfico de colunas sobrepostas (Recharts
    BarChart Projetado/Realizado) + KPIs de desvio
  • client/src/pages/obras/ObraForm.tsx — redesenhado em cards
  • client/src/pages/obras/ObraDetails.tsx — 6 abas: Informações,
    Licitação, Contrato, Financeiro, Medições, Diário


───────────────────────────────────────────────────────────────
  AJUSTE 02 — FISCAL PODE CRIAR OBRAS
───────────────────────────────────────────────────────────────

  • Backend: POST /api/obras agora aceita ADMIN, GESTOR E FISCAL
  • Frontend: botão "+ Nova Obra" aparece para FISCAL também
  • Editar/excluir obras continua restrito a ADMIN/GESTOR


───────────────────────────────────────────────────────────────
  AJUSTE 03 — % EXECUTADO PASSOU A SER CALCULADO
───────────────────────────────────────────────────────────────

  • Campo "% Executado" removido do card Identificação
  • Agora só aparece calculado em tempo real no card Financeiro:
    % Execução = Total Medido / Valor Atualizado × 100


───────────────────────────────────────────────────────────────
  AJUSTE 04 — IA: PREENCHIMENTO AUTOMÁTICO A PARTIR DE DOCUMENTOS
───────────────────────────────────────────────────────────────

Objetivo: usuário envia contrato, OS e relatório de licitação;
Claude Opus 4.6 lê os PDFs e preenche ~30 campos do formulário.

Backend:
  • Dependência: @anthropic-ai/sdk
  • server/src/routes/obrasIA.ts — POST /api/obras/extrair-ia
    - Aceita até 10 arquivos (PDF/PNG/JPG/WebP, 25MB cada)
    - Model: claude-opus-4-6 com adaptive thinking
    - Prompt caching (cache_control: ephemeral) no system prompt
    - Structured outputs via json_schema com anyOf para números
      nullable (restrições: max 14 unions, max 24 opcionais)
    - Strings planas retornam "" quando não identificadas
    - Enums com "" adicionado ao enum como valor "vazio"
    - 35 campos required; modelo devolve todos (com "" ou null)
    - Trata erros: 401 (chave inválida), 429 (rate limit),
      400+"credit balance" (sem créditos), outros 400
  • .env.example e server/.env: var ANTHROPIC_API_KEY

Frontend:
  • client/src/components/obras/ExtracaoIA.tsx — banner gradient
    no topo do ObraForm com drag&drop, lista de arquivos,
    "Preencher com IA" com loading, aviso permanente para
    revisar os dados
  • ObraForm.tsx: função aplicarDadosIA() que mescla o retorno
    no estado, pulando null/undefined/"" (não sobrescreve com
    vazio)

Configuração pelo usuário:
  1. Criar chave em https://console.anthropic.com/settings/keys
  2. Comprar créditos em /settings/billing (mínimo $5 USD)
  3. Colar em server/.env: ANTHROPIC_API_KEY="sk-ant-api03-..."
  4. Reiniciar backend

Custo médio: ~$0.10-0.20 por extração; cai para ~$0.05 a partir
da 2ª chamada graças ao prompt caching.


───────────────────────────────────────────────────────────────
  AJUSTE 05 — UNIÃO IDENTIFICAÇÃO + CONTRATO
───────────────────────────────────────────────────────────────

Antes: 2 cards separados com campos redundantes (status obra vs
status contrato, descrição vs objeto, datas duplicadas).

Agora: 1 card unificado "Identificação e Contrato" no topo do
ObraForm, com sub-divisor visual separando dados gerais dos
dados contratuais. Aditivos e anexos do contrato ficam dentro
deste card.


═══════════════════════════════════════════════════════════════
  COMO RETOMAR O TRABALHO EM FUTURAS SESSÕES
═══════════════════════════════════════════════════════════════

1. Abrir o Claude Code na pasta: claude
2. Dizer: "Leia o README.md e a seção Customizações Posteriores
   do guia; me atualize sobre o estado atual"
3. Claude Code vai carregar a memória do projeto
   (em ~/.claude/projects/...) e ler os docs
4. Pode seguir pedindo novos ajustes por módulo

Próximos módulos a ajustar (ordem sugerida, conforme conversa
prévia):
  • [ ] Manutenção — revisar campos e fluxo
  • [ ] Projetos — revisar fases e campos
  • [ ] Dashboard — ajustar KPIs conforme novos campos de Obras
  • [ ] Relatórios — incluir medições e aditivos nos PDFs/XLSX
  • [ ] Mapa — filtros avançados, legendas
  • [ ] Acesso público — decidir o que expor da nova estrutura

═══════════════════════════════════════════════════════════════
  FIM DAS CUSTOMIZAÇÕES
═══════════════════════════════════════════════════════════════
