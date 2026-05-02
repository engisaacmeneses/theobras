import { Router, Request, Response } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs/promises';
import { randomUUID } from 'crypto';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router({ mergeParams: true });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(authenticate);

const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';

// ── GET /api/obras/:obraId/diario ────────────────────────────────────────────
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const { obraId } = req.params;
    const { dataInicio, dataFim, busca } = req.query;

    const where: Record<string, unknown> = { obraId };
    if (dataInicio || dataFim) {
      const range: Record<string, Date> = {};
      if (dataInicio) range.gte = new Date(String(dataInicio));
      if (dataFim) range.lte = new Date(String(dataFim));
      where.data = range;
    }
    if (busca) where.descricao = { contains: busca, mode: 'insensitive' };

    const registros = await prisma.diario.findMany({
      where,
      orderBy: { data: 'desc' },
      include: { fiscal: { select: { id: true, name: true, email: true } } },
    });
    res.json(registros);
  } catch {
    res.status(500).json({ message: 'Erro ao listar diário.' });
  }
});

// ── GET /api/obras/:obraId/diario/:id ────────────────────────────────────────
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const registro = await prisma.diario.findUnique({
      where: { id: req.params.id },
      include: { fiscal: { select: { id: true, name: true, email: true } } },
    });
    if (!registro) { res.status(404).json({ message: 'Registro não encontrado.' }); return; }
    res.json(registro);
  } catch {
    res.status(500).json({ message: 'Erro ao carregar registro.' });
  }
});

// ── POST /api/obras/:obraId/diario ───────────────────────────────────────────
router.post(
  '/',
  authorize([Role.FISCAL, Role.GESTOR, Role.ADMIN]),
  upload.array('fotos', 10),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { obraId } = req.params;
      const userId = req.user?.id;
      if (!userId) { res.status(401).json({ message: 'Não autenticado.' }); return; }

      const obraExiste = await prisma.obra.findUnique({ where: { id: obraId } });
      if (!obraExiste) { res.status(404).json({ message: 'Obra não encontrada.' }); return; }

      const { descricao, clima, observacoes, data } = req.body as Record<string, string>;
      if (!descricao?.trim()) { res.status(400).json({ message: 'Descrição é obrigatória.' }); return; }

      let atividades: string[] = [];
      if (req.body.atividades) {
        try {
          const parsed = JSON.parse(req.body.atividades);
          if (Array.isArray(parsed)) atividades = parsed.map(String);
        } catch { /* ignora */ }
      }

      // Processa e salva fotos
      const fotosSalvas: string[] = [];
      const arquivos = (req.files as Express.Multer.File[]) ?? [];
      if (arquivos.length > 0) {
        const pasta = path.resolve(UPLOAD_DIR, 'diario', obraId);
        await fs.mkdir(pasta, { recursive: true });
        for (const f of arquivos) {
          const nome = `${Date.now()}_${randomUUID()}.jpg`;
          const destino = path.join(pasta, nome);
          await sharp(f.buffer as never)
            .rotate()
            .resize({ width: 1200, withoutEnlargement: true })
            .jpeg({ quality: 80 })
            .toFile(destino);
          fotosSalvas.push(`/uploads/diario/${obraId}/${nome}`);
        }
      }

      const registro = await prisma.diario.create({
        data: {
          obraId,
          fiscalId: userId,
          data: data ? new Date(data) : new Date(),
          descricao: descricao.trim(),
          atividades,
          fotos: fotosSalvas,
          clima: clima || null,
          observacoes: observacoes || null,
        },
        include: { fiscal: { select: { id: true, name: true, email: true } } },
      });
      res.status(201).json(registro);
    } catch {
      res.status(500).json({ message: 'Erro ao criar registro.' });
    }
  }
);

// ── DELETE /api/obras/:obraId/diario/:id ─────────────────────────────────────
router.delete('/:id', authorize([Role.ADMIN]), async (req: Request, res: Response): Promise<void> => {
  try {
    const registro = await prisma.diario.findUnique({ where: { id: req.params.id } });
    if (!registro) { res.status(404).json({ message: 'Registro não encontrado.' }); return; }

    // Remove fotos do disco (best-effort)
    for (const url of registro.fotos) {
      const rel = url.replace(/^\/uploads\//, '');
      const abs = path.resolve(UPLOAD_DIR, rel);
      await fs.unlink(abs).catch(() => { /* ignora */ });
    }

    await prisma.diario.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch {
    res.status(500).json({ message: 'Erro ao excluir registro.' });
  }
});

export default router;
