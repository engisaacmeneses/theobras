import { Router, Request, Response } from 'express';
import multer from 'multer';
import ExcelJS from 'exceljs';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(authenticate);

const TIPOS = ['CORRETIVA', 'PREVENTIVA', 'URGENTE', 'EMERGENCIAL'];
const STATUS = ['PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA', 'CANCELADA'];
const PRIORIDADES = ['BAIXA', 'MEDIA', 'ALTA', 'CRITICA'];

// ── GET /api/manutencoes/template ────────────────────────────────────────────
router.get('/template', async (_req: Request, res: Response): Promise<void> => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Manutenções');
  ws.columns = [
    { header: 'titulo', key: 'titulo', width: 40 },
    { header: 'descricao', key: 'descricao', width: 50 },
    { header: 'tipo', key: 'tipo', width: 18 },
    { header: 'status', key: 'status', width: 18 },
    { header: 'prioridade', key: 'prioridade', width: 15 },
    { header: 'endereco', key: 'endereco', width: 40 },
    { header: 'bairro', key: 'bairro', width: 20 },
    { header: 'latitude', key: 'latitude', width: 15 },
    { header: 'longitude', key: 'longitude', width: 15 },
  ];
  ws.getRow(1).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2B46' } };
    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
  });
  ws.addRow({
    titulo: 'Troca de lâmpada pública',
    descricao: 'Poste queimado na Av. Frei Serafim',
    tipo: 'CORRETIVA', status: 'PENDENTE', prioridade: 'MEDIA',
    endereco: 'Av. Frei Serafim, 200', bairro: 'Centro',
    latitude: -5.0892, longitude: -42.8019,
  });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=modelo_manutencoes.xlsx');
  await wb.xlsx.write(res);
  res.end();
});

// ── POST /api/manutencoes/import ─────────────────────────────────────────────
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
      if (!row.tipo || !TIPOS.includes(String(row.tipo).toUpperCase())) rowErrors.push(`Tipo inválido. Use: ${TIPOS.join(', ')}`);
      if (row.status && !STATUS.includes(String(row.status).toUpperCase())) rowErrors.push(`Status inválido. Use: ${STATUS.join(', ')}`);
      if (row.prioridade && !PRIORIDADES.includes(String(row.prioridade).toUpperCase())) rowErrors.push(`Prioridade inválida. Use: ${PRIORIDADES.join(', ')}`);
      if (rowErrors.length > 0) errors.push({ row: i + 2, message: rowErrors.join('; ') });
      return { ...row, _erros: rowErrors, _valido: rowErrors.length === 0 };
    });

    const totalValidos = preview.filter(r => r._valido).length;
    res.json({ preview, totalValidos, totalLinhas: rows.length, errors });
  } catch {
    res.status(500).json({ message: 'Erro ao processar arquivo.' });
  }
});

// ── POST /api/manutencoes/import/confirm ─────────────────────────────────────
router.post('/import/confirm', authorize([Role.ADMIN, Role.GESTOR]), async (req: Request, res: Response): Promise<void> => {
  const { manutencoes } = req.body as { manutencoes: Record<string, unknown>[] };
  if (!Array.isArray(manutencoes) || manutencoes.length === 0) {
    res.status(400).json({ message: 'Nenhum registro para importar.' });
    return;
  }
  try {
    const created = await prisma.$transaction(
      manutencoes.map(m => prisma.manutencao.create({
        data: {
          titulo: String(m.titulo),
          descricao: m.descricao ? String(m.descricao) : undefined,
          tipo: String(m.tipo).toUpperCase() as never,
          status: m.status ? (String(m.status).toUpperCase() as never) : 'PENDENTE',
          prioridade: m.prioridade ? (String(m.prioridade).toUpperCase() as never) : 'MEDIA',
          endereco: m.endereco ? String(m.endereco) : undefined,
          bairro: m.bairro ? String(m.bairro) : undefined,
          latitude: m.latitude ? Number(m.latitude) : undefined,
          longitude: m.longitude ? Number(m.longitude) : undefined,
        },
      }))
    );
    res.json({ importadas: created.length, message: `${created.length} manutenções importadas com sucesso.` });
  } catch {
    res.status(500).json({ message: 'Erro ao importar manutenções.' });
  }
});

// ── GET /api/manutencoes ─────────────────────────────────────────────────────
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = '1', limit = '10', q, tipo, status, prioridade } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where: Record<string, unknown> = {};
    if (q) where.titulo = { contains: q, mode: 'insensitive' };
    if (tipo) where.tipo = tipo;
    if (status) where.status = status;
    if (prioridade) where.prioridade = prioridade;

    const [manutencoes, total] = await Promise.all([
      prisma.manutencao.findMany({
        where, skip, take: Number(limit), orderBy: { createdAt: 'desc' },
        include: { responsavel: { select: { id: true, name: true } } },
      }),
      prisma.manutencao.count({ where }),
    ]);
    res.json({ manutencoes, total, page: Number(page), limit: Number(limit) });
  } catch {
    res.status(500).json({ message: 'Erro ao listar manutenções.' });
  }
});

// ── GET /api/manutencoes/:id ─────────────────────────────────────────────────
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const m = await prisma.manutencao.findUnique({
      where: { id: req.params.id },
      include: { responsavel: { select: { id: true, name: true, email: true } } },
    });
    if (!m) { res.status(404).json({ message: 'Manutenção não encontrada.' }); return; }
    res.json(m);
  } catch {
    res.status(500).json({ message: 'Erro ao carregar manutenção.' });
  }
});

// ── POST /api/manutencoes ────────────────────────────────────────────────────
router.post('/', authorize([Role.ADMIN, Role.GESTOR]), async (req: Request, res: Response): Promise<void> => {
  try {
    const m = await prisma.manutencao.create({ data: req.body });
    res.status(201).json(m);
  } catch {
    res.status(500).json({ message: 'Erro ao criar manutenção.' });
  }
});

// ── PUT /api/manutencoes/:id ─────────────────────────────────────────────────
router.put('/:id', authorize([Role.ADMIN, Role.GESTOR]), async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, createdAt, updatedAt, responsavel, ...data } = req.body;
    const m = await prisma.manutencao.update({ where: { id: req.params.id }, data });
    res.json(m);
  } catch {
    res.status(500).json({ message: 'Erro ao atualizar manutenção.' });
  }
});

// ── DELETE /api/manutencoes/:id ──────────────────────────────────────────────
router.delete('/:id', authorize([Role.ADMIN]), async (req: Request, res: Response): Promise<void> => {
  try {
    await prisma.manutencao.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch {
    res.status(500).json({ message: 'Erro ao excluir manutenção.' });
  }
});

export default router;
