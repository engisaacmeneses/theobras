import { Router, Request, Response } from 'express';
import multer from 'multer';
import ExcelJS from 'exceljs';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(authenticate);

const FASES = ['ESTUDO_PRELIMINAR', 'PROJETO_BASICO', 'PROJETO_EXECUTIVO', 'ORCAMENTO', 'CRONOGRAMA', 'APROVADO'];
const STATUS = ['EM_ELABORACAO', 'EM_REVISAO', 'APROVADO', 'ARQUIVADO'];

// ── GET /api/projetos/template ───────────────────────────────────────────────
router.get('/template', async (_req: Request, res: Response): Promise<void> => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Projetos');
  ws.columns = [
    { header: 'titulo', key: 'titulo', width: 40 },
    { header: 'descricao', key: 'descricao', width: 50 },
    { header: 'fase', key: 'fase', width: 22 },
    { header: 'status', key: 'status', width: 20 },
    { header: 'valorEstimado', key: 'valorEstimado', width: 18 },
    { header: 'dataEntrega', key: 'dataEntrega', width: 18 },
  ];
  ws.getRow(1).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2B46' } };
    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
  });
  ws.addRow({
    titulo: 'Revitalização da Praça da Bandeira',
    descricao: 'Projeto executivo de revitalização',
    fase: 'PROJETO_BASICO', status: 'EM_ELABORACAO',
    valorEstimado: 250000, dataEntrega: '2024-12-30',
  });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=modelo_projetos.xlsx');
  await wb.xlsx.write(res);
  res.end();
});

// ── POST /api/projetos/import ────────────────────────────────────────────────
router.post('/import', authorize([Role.ADMIN, Role.GESTOR]), upload.single('file'), async (req: Request, res: Response): Promise<void> => {
  if (!req.file) { res.status(400).json({ message: 'Arquivo não enviado.' }); return; }
  try {
    const rows: Record<string, unknown>[] = [];
    const errors: { row: number; message: string }[] = [];

    if (req.file.mimetype === 'text/csv' || req.file.originalname.endsWith('.csv')) {
      const lines = req.file.buffer.toString('utf-8').split('\n').filter(Boolean);
      const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
      for (let i = 1; i < lines.length; i++) {
        const vals = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        const row: Record<string, unknown> = {};
        headers.forEach((h, idx) => { row[h] = vals[idx] ?? ''; });
        rows.push(row);
      }
    } else {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(req.file.buffer as never);
      const ws = wb.worksheets[0];
      const headers: string[] = [];
      ws.getRow(1).eachCell(cell => headers.push(String(cell.value ?? '')));
      ws.eachRow((row, rowNum) => {
        if (rowNum === 1) return;
        const obj: Record<string, unknown> = {};
        row.eachCell((cell, colNum) => { obj[headers[colNum - 1]] = cell.value; });
        rows.push(obj);
      });
    }

    const preview = rows.slice(0, 50).map((row, i) => {
      const rowErrors: string[] = [];
      if (!row.titulo) rowErrors.push('Título obrigatório');
      if (row.fase && !FASES.includes(String(row.fase).toUpperCase())) rowErrors.push(`Fase inválida. Use: ${FASES.join(', ')}`);
      if (row.status && !STATUS.includes(String(row.status).toUpperCase())) rowErrors.push(`Status inválido. Use: ${STATUS.join(', ')}`);
      if (rowErrors.length > 0) errors.push({ row: i + 2, message: rowErrors.join('; ') });
      return { ...row, _erros: rowErrors, _valido: rowErrors.length === 0 };
    });

    const totalValidos = preview.filter(r => r._valido).length;
    res.json({ preview, totalValidos, totalLinhas: rows.length, errors });
  } catch {
    res.status(500).json({ message: 'Erro ao processar arquivo.' });
  }
});

// ── POST /api/projetos/import/confirm ────────────────────────────────────────
router.post('/import/confirm', authorize([Role.ADMIN, Role.GESTOR]), async (req: Request, res: Response): Promise<void> => {
  const { projetos } = req.body as { projetos: Record<string, unknown>[] };
  if (!Array.isArray(projetos) || projetos.length === 0) {
    res.status(400).json({ message: 'Nenhum registro para importar.' });
    return;
  }
  try {
    const created = await prisma.$transaction(
      projetos.map(p => prisma.projeto.create({
        data: {
          titulo: String(p.titulo),
          descricao: p.descricao ? String(p.descricao) : undefined,
          fase: p.fase ? (String(p.fase).toUpperCase() as never) : 'ESTUDO_PRELIMINAR',
          status: p.status ? (String(p.status).toUpperCase() as never) : 'EM_ELABORACAO',
          valorEstimado: p.valorEstimado ? Number(p.valorEstimado) : undefined,
          dataEntrega: p.dataEntrega ? new Date(String(p.dataEntrega)) : undefined,
        },
      }))
    );
    res.json({ importadas: created.length, message: `${created.length} projetos importados com sucesso.` });
  } catch {
    res.status(500).json({ message: 'Erro ao importar projetos.' });
  }
});

// ── GET /api/projetos ────────────────────────────────────────────────────────
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = '1', limit = '10', q, fase, status } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where: Record<string, unknown> = {};
    if (q) where.titulo = { contains: q, mode: 'insensitive' };
    if (fase) where.fase = fase;
    if (status) where.status = status;

    const [projetos, total] = await Promise.all([
      prisma.projeto.findMany({
        where, skip, take: Number(limit), orderBy: { createdAt: 'desc' },
        include: { responsavel: { select: { id: true, name: true } } },
      }),
      prisma.projeto.count({ where }),
    ]);
    res.json({ projetos, total, page: Number(page), limit: Number(limit) });
  } catch {
    res.status(500).json({ message: 'Erro ao listar projetos.' });
  }
});

// ── GET /api/projetos/:id ────────────────────────────────────────────────────
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const p = await prisma.projeto.findUnique({
      where: { id: req.params.id },
      include: { responsavel: { select: { id: true, name: true, email: true } } },
    });
    if (!p) { res.status(404).json({ message: 'Projeto não encontrado.' }); return; }
    res.json(p);
  } catch {
    res.status(500).json({ message: 'Erro ao carregar projeto.' });
  }
});

// ── POST /api/projetos ───────────────────────────────────────────────────────
router.post('/', authorize([Role.ADMIN, Role.GESTOR]), async (req: Request, res: Response): Promise<void> => {
  try {
    const p = await prisma.projeto.create({ data: req.body });
    res.status(201).json(p);
  } catch {
    res.status(500).json({ message: 'Erro ao criar projeto.' });
  }
});

// ── PUT /api/projetos/:id ────────────────────────────────────────────────────
router.put('/:id', authorize([Role.ADMIN, Role.GESTOR]), async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, createdAt, updatedAt, responsavel, ...data } = req.body;
    const p = await prisma.projeto.update({ where: { id: req.params.id }, data });
    res.json(p);
  } catch {
    res.status(500).json({ message: 'Erro ao atualizar projeto.' });
  }
});

// ── DELETE /api/projetos/:id ─────────────────────────────────────────────────
router.delete('/:id', authorize([Role.ADMIN]), async (req: Request, res: Response): Promise<void> => {
  try {
    await prisma.projeto.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch {
    res.status(500).json({ message: 'Erro ao excluir projeto.' });
  }
});

export default router;
