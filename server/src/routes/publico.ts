import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';

const router = Router();

// Todas as rotas deste arquivo são PÚBLICAS (sem authenticate)

// ── GET /api/publico/stats ───────────────────────────────────────────────────
router.get('/stats', async (_req: Request, res: Response): Promise<void> => {
  try {
    const [totalObras, obrasPorTipoRaw, obrasPorStatusRaw] = await Promise.all([
      prisma.obra.count(),
      prisma.obra.groupBy({ by: ['tipo'], _count: true }),
      prisma.obra.groupBy({ by: ['status'], _count: true }),
    ]);

    const obrasPorTipo: Record<string, number> = {};
    obrasPorTipoRaw.forEach(r => { obrasPorTipo[r.tipo] = r._count; });
    const obrasPorStatus: Record<string, number> = {};
    obrasPorStatusRaw.forEach(r => { obrasPorStatus[r.status] = r._count; });

    res.json({ totalObras, obrasPorTipo, obrasPorStatus });
  } catch {
    res.status(500).json({ message: 'Erro ao carregar estatísticas.' });
  }
});

// ── GET /api/publico/obras ───────────────────────────────────────────────────
router.get('/obras', async (_req: Request, res: Response): Promise<void> => {
  try {
    const obras = await prisma.obra.findMany({
      select: {
        id: true, titulo: true, tipo: true, status: true,
        endereco: true, bairro: true,
        latitude: true, longitude: true,
        percentualExecutado: true,
        // Omitidos: valor, observacoes, responsavelId
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(obras);
  } catch {
    res.status(500).json({ message: 'Erro ao listar obras.' });
  }
});

// ── GET /api/publico/obras/:id ───────────────────────────────────────────────
router.get('/obras/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const obra = await prisma.obra.findUnique({
      where: { id: req.params.id },
      select: {
        id: true, titulo: true, descricao: true, tipo: true, status: true,
        endereco: true, bairro: true,
        latitude: true, longitude: true,
        percentualExecutado: true,
        dataInicio: true, previsaoFim: true, dataConclusao: true,
        // Omitidos: valor, observacoes, responsavelId, diarios completos
      },
    });
    if (!obra) { res.status(404).json({ message: 'Obra não encontrada.' }); return; }
    res.json(obra);
  } catch {
    res.status(500).json({ message: 'Erro ao carregar obra.' });
  }
});

export default router;
