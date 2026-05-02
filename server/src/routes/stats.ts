import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.use(authenticate);

// GET /api/stats/dashboard
router.get('/dashboard', async (req: Request, res: Response): Promise<void> => {
  try {
    const { tipo, status, dataInicio, dataFim } = req.query;

    const obraWhere: Record<string, unknown> = {};
    if (tipo) obraWhere.tipo = tipo;
    if (status) obraWhere.status = status;
    if (dataInicio || dataFim) {
      obraWhere.dataInicio = {};
      if (dataInicio) (obraWhere.dataInicio as Record<string, unknown>).gte = new Date(dataInicio as string);
      if (dataFim) (obraWhere.dataInicio as Record<string, unknown>).lte = new Date(dataFim as string);
    }

    const [
      obras,
      manutencoes,
      projetos,
    ] = await Promise.all([
      prisma.obra.findMany({ where: obraWhere, select: { tipo: true, status: true, valor: true, percentualExecutado: true, dataInicio: true } }),
      prisma.manutencao.findMany({ select: { tipo: true, status: true, prioridade: true } }),
      prisma.projeto.findMany({ select: { fase: true, status: true } }),
    ]);

    // KPIs de obras
    const totalObras = obras.length;
    const obrasAtivas = obras.filter(o => o.status === 'EM_ANDAMENTO').length;
    const valorTotalInvestido = obras.reduce((sum, o) => sum + (o.valor ? Number(o.valor) : 0), 0);
    const taxaExecucaoMedia = totalObras > 0
      ? obras.reduce((sum, o) => sum + o.percentualExecutado, 0) / totalObras
      : 0;

    // Por tipo
    const totalObrasPorTipo: Record<string, number> = {};
    obras.forEach(o => { totalObrasPorTipo[o.tipo] = (totalObrasPorTipo[o.tipo] || 0) + 1; });

    // Por status
    const totalObrasPorStatus: Record<string, number> = {};
    obras.forEach(o => { totalObrasPorStatus[o.status] = (totalObrasPorStatus[o.status] || 0) + 1; });

    // Manutenções
    const totalManutencoes = manutencoes.length;
    const manutencoesPendentes = manutencoes.filter(m => m.status === 'PENDENTE' || m.status === 'EM_ANDAMENTO').length;
    const manutencoesUrgentes = manutencoes.filter(m => m.prioridade === 'ALTA' || m.prioridade === 'CRITICA').length;

    const manutencoesPorTipo: Record<string, number> = {};
    manutencoes.forEach(m => { manutencoesPorTipo[m.tipo] = (manutencoesPorTipo[m.tipo] || 0) + 1; });

    const manutencoesPorPrioridade: Record<string, number> = {};
    manutencoes.forEach(m => { manutencoesPorPrioridade[m.prioridade] = (manutencoesPorPrioridade[m.prioridade] || 0) + 1; });

    // Projetos
    const totalProjetos = projetos.length;
    const projetosPorFase: Record<string, number> = {};
    projetos.forEach(p => { projetosPorFase[p.fase] = (projetosPorFase[p.fase] || 0) + 1; });

    // Evolução mensal — últimos 12 meses
    const hoje = new Date();
    const evolucaoMensal = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(hoje.getFullYear(), hoje.getMonth() - (11 - i), 1);
      const label = d.toLocaleString('pt-BR', { month: 'short', year: '2-digit' });
      const count = obras.filter(o => {
        if (!o.dataInicio) return false;
        const di = new Date(o.dataInicio);
        return di.getFullYear() === d.getFullYear() && di.getMonth() === d.getMonth();
      }).length;
      return { mes: label, obras: count };
    });

    res.json({
      totalObras,
      obrasAtivas,
      totalObrasPorTipo,
      totalObrasPorStatus,
      valorTotalInvestido,
      taxaExecucaoMedia: Math.round(taxaExecucaoMedia),
      totalManutencoes,
      manutencoesPendentes,
      manutencoesUrgentes,
      manutencoesPorTipo,
      manutencoesPorPrioridade,
      totalProjetos,
      projetosPorFase,
      evolucaoMensal,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Erro ao carregar estatísticas.' });
  }
});

export default router;
