import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import statsRoutes from './routes/stats';
import obrasRoutes from './routes/obras';
import obrasIARoutes from './routes/obrasIA';
import manutencaoRoutes from './routes/manutencao';
import projetosRoutes from './routes/projetos';
import diarioRoutes from './routes/diario';
import aditivosRoutes from './routes/aditivos';
import medicoesRoutes from './routes/medicoes';
import planilhaRoutes from './routes/planilha';
import anexosRoutes from './routes/anexos';
import relatoriosRoutes from './routes/relatorios';
import publicoRoutes from './routes/publico';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// CORS com allowlist configurável (separadas por vírgula em CORS_ORIGIN; sem valor = aceita tudo em dev)
const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:5173,http://localhost:4173')
  .split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true); // Requests sem Origin (curl, server-to-server)
    if (corsOrigins.includes('*') || corsOrigins.includes(origin)) return cb(null, true);
    cb(new Error('Bloqueado pelo CORS'));
  },
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir uploads estáticos
const uploadDir = process.env.UPLOAD_DIR || 'uploads';
app.use('/uploads', express.static(path.resolve(uploadDir)));

// Rotas
app.use('/api/publico', publicoRoutes); // público, sem autenticação
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/obras', obrasIARoutes);
app.use('/api/obras', obrasRoutes);
app.use('/api/manutencoes', manutencaoRoutes);
app.use('/api/projetos', projetosRoutes);
app.use('/api/obras/:obraId/diario', diarioRoutes);
app.use('/api/obras/:obraId/aditivos', aditivosRoutes);
app.use('/api/obras/:obraId/medicoes', medicoesRoutes);
app.use('/api/obras/:obraId/planilha', planilhaRoutes);
app.use('/api/anexos', anexosRoutes);
app.use('/api/relatorios', relatoriosRoutes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`TheObras Server rodando na porta ${PORT}`);
});

export default app;
