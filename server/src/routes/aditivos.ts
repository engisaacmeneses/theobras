import { Router, Request, Response } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router({ mergeParams: true });
router.use(authenticate);

// GET /api/obras/:obraId/aditivos
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const lista = await prisma.aditivo.findMany({
      where: { obraId: req.params.obraId },
      orderBy: { data: 'desc' },
      include: { anexos: true },
    });
    res.json(lista);
  } catch {
    res.status(500).json({ message: 'Erro ao listar aditivos.' });
  }
});

// POST /api/obras/:obraId/aditivos
router.post('/', authorize([Role.ADMIN, Role.GESTOR, Role.FISCAL]), async (req: Request, res: Response): Promise<void> => {
  try {
    const { tipo, numero, data, valor, prazoDias, justificativa, processoSei } = req.body;
    if (!tipo || !data) { res.status(400).json({ message: 'Tipo e data são obrigatórios.' }); return; }
    const aditivo = await prisma.aditivo.create({
      data: {
        obraId: req.params.obraId,
        tipo, numero: numero || null,
        data: new Date(data),
        valor: valor !== '' && valor != null ? Number(valor) : null,
        prazoDias: prazoDias !== '' && prazoDias != null ? Number(prazoDias) : null,
        justificativa: justificativa || null,
        processoSei: processoSei || null,
      },
    });
    res.status(201).json(aditivo);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erro ao criar aditivo.' });
  }
});

// PUT /api/obras/:obraId/aditivos/:id
router.put('/:id', authorize([Role.ADMIN, Role.GESTOR, Role.FISCAL]), async (req: Request, res: Response): Promise<void> => {
  try {
    const { tipo, numero, data, valor, prazoDias, justificativa, processoSei } = req.body;
    const aditivo = await prisma.aditivo.update({
      where: { id: req.params.id },
      data: {
        tipo, numero: numero || null,
        data: data ? new Date(data) : undefined,
        valor: valor !== '' && valor != null ? Number(valor) : null,
        prazoDias: prazoDias !== '' && prazoDias != null ? Number(prazoDias) : null,
        justificativa: justificativa || null,
        processoSei: processoSei || null,
      },
    });
    res.json(aditivo);
  } catch {
    res.status(500).json({ message: 'Erro ao atualizar aditivo.' });
  }
});

// DELETE /api/obras/:obraId/aditivos/:id
router.delete('/:id', authorize([Role.ADMIN, Role.GESTOR, Role.FISCAL]), async (req: Request, res: Response): Promise<void> => {
  try {
    await prisma.aditivo.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch {
    res.status(500).json({ message: 'Erro ao excluir aditivo.' });
  }
});

export default router;
