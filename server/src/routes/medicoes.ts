import { Router, Request, Response } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router({ mergeParams: true });
router.use(authenticate);

// GET /api/obras/:obraId/medicoes — ordenado cronologicamente
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const lista = await prisma.medicao.findMany({
      where: { obraId: req.params.obraId },
      orderBy: [{ ano: 'asc' }, { mes: 'asc' }],
      include: { anexos: true },
    });

    // Totais agregados úteis para o frontend
    const totalProjetado = lista.reduce((s, m) => s + (m.valorProjetado ? Number(m.valorProjetado) : 0), 0);
    const totalMedido = lista.reduce((s, m) => s + (m.valorMedido ? Number(m.valorMedido) : 0), 0);

    res.json({ medicoes: lista, totalProjetado, totalMedido });
  } catch {
    res.status(500).json({ message: 'Erro ao listar medições.' });
  }
});

// POST /api/obras/:obraId/medicoes — upsert por (obraId, mes, ano)
router.post('/', authorize([Role.ADMIN, Role.GESTOR, Role.FISCAL]), async (req: Request, res: Response): Promise<void> => {
  try {
    const { mes, ano, valorProjetado, valorMedido, dataMedicao, numeroMedicao, observacoes } = req.body;
    const m = Number(mes), a = Number(ano);
    if (!m || m < 1 || m > 12 || !a) { res.status(400).json({ message: 'Mês (1-12) e ano são obrigatórios.' }); return; }

    const data = {
      obraId: req.params.obraId, mes: m, ano: a,
      valorProjetado: valorProjetado !== '' && valorProjetado != null ? Number(valorProjetado) : null,
      valorMedido:    valorMedido    !== '' && valorMedido    != null ? Number(valorMedido)    : null,
      dataMedicao: dataMedicao ? new Date(dataMedicao) : null,
      numeroMedicao: numeroMedicao || null,
      observacoes: observacoes || null,
    };

    const medicao = await prisma.medicao.upsert({
      where: { obraId_mes_ano: { obraId: req.params.obraId, mes: m, ano: a } },
      create: data,
      update: data,
    });
    res.status(201).json(medicao);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erro ao salvar medição.' });
  }
});

// PUT /api/obras/:obraId/medicoes/:id
router.put('/:id', authorize([Role.ADMIN, Role.GESTOR, Role.FISCAL]), async (req: Request, res: Response): Promise<void> => {
  try {
    const { valorProjetado, valorMedido, dataMedicao, numeroMedicao, observacoes } = req.body;
    const medicao = await prisma.medicao.update({
      where: { id: req.params.id },
      data: {
        valorProjetado: valorProjetado !== '' && valorProjetado != null ? Number(valorProjetado) : null,
        valorMedido:    valorMedido    !== '' && valorMedido    != null ? Number(valorMedido)    : null,
        dataMedicao: dataMedicao ? new Date(dataMedicao) : null,
        numeroMedicao: numeroMedicao || null,
        observacoes: observacoes || null,
      },
    });
    res.json(medicao);
  } catch {
    res.status(500).json({ message: 'Erro ao atualizar medição.' });
  }
});

// DELETE /api/obras/:obraId/medicoes/:id
router.delete('/:id', authorize([Role.ADMIN, Role.GESTOR]), async (req: Request, res: Response): Promise<void> => {
  try {
    await prisma.medicao.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch {
    res.status(500).json({ message: 'Erro ao excluir medição.' });
  }
});

export default router;
