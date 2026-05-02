import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import { randomUUID } from 'crypto';
import { CategoriaAnexo, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
router.use(authenticate);

const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';
const CATEGORIAS_VALIDAS: CategoriaAnexo[] = ['LICITACAO', 'CONTRATO', 'ADITIVO', 'MEDICAO', 'GERAL'];

// POST /api/anexos — upload de arquivo vinculado a uma obra (e opcionalmente aditivo/medicao)
router.post(
  '/',
  authorize([Role.ADMIN, Role.GESTOR, Role.FISCAL]),
  upload.single('arquivo'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.file) { res.status(400).json({ message: 'Arquivo não enviado.' }); return; }
      const { obraId, aditivoId, medicaoId, categoria } = req.body as Record<string, string>;
      if (!obraId) { res.status(400).json({ message: 'obraId é obrigatório.' }); return; }
      if (!CATEGORIAS_VALIDAS.includes(categoria as CategoriaAnexo)) {
        res.status(400).json({ message: 'Categoria inválida.' });
        return;
      }

      // Salva no disco em uploads/obras/{obraId}/{categoria}/
      const safeOriginal = req.file.originalname.replace(/[^\w.\-]/g, '_').slice(0, 80);
      const nome = `${Date.now()}_${randomUUID().slice(0, 8)}_${safeOriginal}`;
      const pasta = path.resolve(UPLOAD_DIR, 'obras', obraId, categoria.toLowerCase());
      await fs.mkdir(pasta, { recursive: true });
      const destino = path.join(pasta, nome);
      await fs.writeFile(destino, req.file.buffer);

      const anexo = await prisma.anexo.create({
        data: {
          obraId,
          aditivoId: aditivoId || null,
          medicaoId: medicaoId || null,
          categoria: categoria as CategoriaAnexo,
          nomeOriginal: req.file.originalname,
          caminho: `/uploads/obras/${obraId}/${categoria.toLowerCase()}/${nome}`,
          mimeType: req.file.mimetype,
          tamanho: req.file.size,
          uploadedById: req.user?.id ?? null,
        },
      });

      res.status(201).json(anexo);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Erro ao salvar anexo.' });
    }
  }
);

// GET /api/anexos?obraId=&categoria=&aditivoId=&medicaoId=
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const where: Record<string, unknown> = {};
    if (req.query.obraId) where.obraId = String(req.query.obraId);
    if (req.query.aditivoId) where.aditivoId = String(req.query.aditivoId);
    if (req.query.medicaoId) where.medicaoId = String(req.query.medicaoId);
    if (req.query.categoria) where.categoria = req.query.categoria;
    const lista = await prisma.anexo.findMany({ where, orderBy: { createdAt: 'desc' } });
    res.json(lista);
  } catch {
    res.status(500).json({ message: 'Erro ao listar anexos.' });
  }
});

// DELETE /api/anexos/:id
router.delete('/:id', authorize([Role.ADMIN, Role.GESTOR]), async (req: Request, res: Response): Promise<void> => {
  try {
    const anexo = await prisma.anexo.findUnique({ where: { id: req.params.id } });
    if (!anexo) { res.status(404).json({ message: 'Anexo não encontrado.' }); return; }

    const rel = anexo.caminho.replace(/^\/uploads\//, '');
    const abs = path.resolve(UPLOAD_DIR, rel);
    await fs.unlink(abs).catch(() => { /* ignora */ });

    await prisma.anexo.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch {
    res.status(500).json({ message: 'Erro ao excluir anexo.' });
  }
});

export default router;
