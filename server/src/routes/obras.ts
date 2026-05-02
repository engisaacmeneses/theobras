import { Router, Request, Response } from 'express';
import multer from 'multer';
import ExcelJS from 'exceljs';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(authenticate);

// ── GET /api/obras/template — baixa modelo xlsx ──────────────────────────────
router.get('/template', async (_req: Request, res: Response): Promise<void> => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Obras');

  ws.columns = [
    { header: 'titulo', key: 'titulo', width: 40 },
    { header: 'descricao', key: 'descricao', width: 50 },
    { header: 'tipo', key: 'tipo', width: 20 },
    { header: 'status', key: 'status', width: 20 },
    { header: 'endereco', key: 'endereco', width: 40 },
    { header: 'bairro', key: 'bairro', width: 20 },
    { header: 'latitude', key: 'latitude', width: 15 },
    { header: 'longitude', key: 'longitude', width: 15 },
    { header: 'valor', key: 'valor', width: 18 },
    { header: 'percentualExecutado', key: 'percentualExecutado', width: 22 },
    { header: 'dataInicio', key: 'dataInicio', width: 18 },
    { header: 'previsaoFim', key: 'previsaoFim', width: 18 },
  ];

  // Estilo do cabeçalho
  ws.getRow(1).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2B46' } };
    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
  });

  // Linha de exemplo
  ws.addRow({
    titulo: 'Pavimentação Rua das Flores',
    descricao: 'Recapeamento asfáltico',
    tipo: 'PAVIMENTACAO',
    status: 'EM_ANDAMENTO',
    endereco: 'Rua das Flores, 100',
    bairro: 'Centro',
    latitude: -5.0892,
    longitude: -42.8019,
    valor: 500000,
    percentualExecutado: 30,
    dataInicio: '2024-01-15',
    previsaoFim: '2024-06-30',
  });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=modelo_obras.xlsx');
  await wb.xlsx.write(res);
  res.end();
});

// ── GET /api/obras/mapa ───────────────────────────────────────────────────────
router.get('/mapa', async (_req: Request, res: Response): Promise<void> => {
  try {
    const obras = await prisma.obra.findMany({
      where: { latitude: { not: null }, longitude: { not: null } },
      select: {
        id: true, titulo: true, tipo: true, status: true,
        latitude: true, longitude: true, valor: true,
        percentualExecutado: true, bairro: true, endereco: true,
      },
    });
    res.json(obras);
  } catch {
    res.status(500).json({ message: 'Erro ao carregar obras para o mapa.' });
  }
});

// ── POST /api/obras/import — preview ─────────────────────────────────────────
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

    const TIPOS_VALIDOS = ['MOBILIDADE', 'INFRAESTRUTURA', 'EDIFICACAO', 'PAVIMENTACAO', 'SANEAMENTO'];
    const STATUS_VALIDOS = ['PLANEJADA', 'EM_LICITACAO', 'EM_ANDAMENTO', 'PARALISADA', 'CONCLUIDA', 'CANCELADA'];

    const preview = rows.slice(0, 50).map((row, i) => {
      const rowErrors: string[] = [];
      if (!row.titulo) rowErrors.push('Título obrigatório');
      if (!row.tipo || !TIPOS_VALIDOS.includes(String(row.tipo).toUpperCase())) {
        rowErrors.push(`Tipo inválido. Use: ${TIPOS_VALIDOS.join(', ')}`);
      }
      if (row.status && !STATUS_VALIDOS.includes(String(row.status).toUpperCase())) {
        rowErrors.push(`Status inválido. Use: ${STATUS_VALIDOS.join(', ')}`);
      }
      if (rowErrors.length > 0) errors.push({ row: i + 2, message: rowErrors.join('; ') });
      return { ...row, _erros: rowErrors, _valido: rowErrors.length === 0 };
    });

    const totalValidos = preview.filter(r => r._valido).length;
    res.json({ preview, totalValidos, totalLinhas: rows.length, errors });
  } catch {
    res.status(500).json({ message: 'Erro ao processar arquivo.' });
  }
});

// ── POST /api/obras/import/confirm ───────────────────────────────────────────
router.post('/import/confirm', authorize([Role.ADMIN, Role.GESTOR]), async (req: Request, res: Response): Promise<void> => {
  const { obras: obrasData } = req.body as { obras: Record<string, unknown>[] };
  if (!Array.isArray(obrasData) || obrasData.length === 0) {
    res.status(400).json({ message: 'Nenhum registro para importar.' });
    return;
  }

  try {
    const created = await prisma.$transaction(
      obrasData.map(o => prisma.obra.create({
        data: {
          titulo: String(o.titulo),
          descricao: o.descricao ? String(o.descricao) : undefined,
          tipo: String(o.tipo).toUpperCase() as never,
          status: o.status ? (String(o.status).toUpperCase() as never) : 'PLANEJADA',
          endereco: o.endereco ? String(o.endereco) : undefined,
          bairro: o.bairro ? String(o.bairro) : undefined,
          latitude: o.latitude ? Number(o.latitude) : undefined,
          longitude: o.longitude ? Number(o.longitude) : undefined,
          valor: o.valor ? Number(o.valor) : undefined,
          percentualExecutado: o.percentualExecutado ? Number(o.percentualExecutado) : 0,
          dataInicio: o.dataInicio ? new Date(String(o.dataInicio)) : undefined,
          previsaoFim: o.previsaoFim ? new Date(String(o.previsaoFim)) : undefined,
        },
      }))
    );
    res.json({ importadas: created.length, message: `${created.length} obras importadas com sucesso.` });
  } catch {
    res.status(500).json({ message: 'Erro ao importar obras.' });
  }
});

// ── GET /api/obras ────────────────────────────────────────────────────────────
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = '1', limit = '10', q, tipo, status } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where: Record<string, unknown> = {};
    if (q) where.titulo = { contains: q, mode: 'insensitive' };
    if (tipo) where.tipo = tipo;
    if (status) where.status = status;

    const [obras, total] = await Promise.all([
      prisma.obra.findMany({
        where, skip, take: Number(limit), orderBy: { createdAt: 'desc' },
        include: { responsavel: { select: { id: true, name: true } } },
      }),
      prisma.obra.count({ where }),
    ]);
    res.json({ obras, total, page: Number(page), limit: Number(limit) });
  } catch {
    res.status(500).json({ message: 'Erro ao listar obras.' });
  }
});

// ── GET /api/obras/:id ────────────────────────────────────────────────────────
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const obra = await prisma.obra.findUnique({
      where: { id: req.params.id },
      include: {
        responsavel: { select: { id: true, name: true, email: true } },
        diarios: {
          orderBy: { data: 'desc' }, take: 20,
          include: { fiscal: { select: { id: true, name: true } } },
        },
        aditivos: {
          orderBy: { data: 'desc' },
          include: { anexos: true },
        },
        anexos: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!obra) { res.status(404).json({ message: 'Obra não encontrada.' }); return; }

    // Calcula totais derivados
    const totalMedido = await prisma.medicao.aggregate({
      where: { obraId: obra.id },
      _sum: { valorMedido: true },
    });

    res.json({
      ...obra,
      _calculados: {
        totalMedido: totalMedido._sum.valorMedido ?? 0,
      },
    });
  } catch {
    res.status(500).json({ message: 'Erro ao carregar obra.' });
  }
});

// Campos relacionais e derivados que NÃO devem ir para o create/update direto
const STRIPPED_FIELDS = [
  'id', 'createdAt', 'updatedAt',
  'responsavel', 'diarios', 'aditivos', 'medicoes', 'anexos',
  '_calculados',
];

const DATE_FIELDS = [
  'dataInicio', 'previsaoFim', 'dataConclusao',
  'dataBaseLicitacao', 'dataHomologacao',
  'dataAssinatura', 'vigenciaContrato',
  'validadeLicencaAmb',
];

function sanitizeObraPayload(body: Record<string, unknown>): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body)) {
    if (STRIPPED_FIELDS.includes(k)) continue;
    if (DATE_FIELDS.includes(k) && typeof v === 'string' && v) {
      data[k] = new Date(v);
    } else if (v === '' || v === undefined) {
      data[k] = null;
    } else {
      data[k] = v;
    }
  }
  return data;
}

// ── POST /api/obras ───────────────────────────────────────────────────────────
router.post('/', authorize([Role.ADMIN, Role.GESTOR, Role.FISCAL]), async (req: Request, res: Response): Promise<void> => {
  try {
    const data = sanitizeObraPayload(req.body);
    const obra = await prisma.obra.create({ data: data as never });
    res.status(201).json(obra);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erro ao criar obra.' });
  }
});

// ── PUT /api/obras/:id ────────────────────────────────────────────────────────
router.put('/:id', authorize([Role.ADMIN, Role.GESTOR, Role.FISCAL]), async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.obra.findUnique({ where: { id: req.params.id } });
    if (!existing) { res.status(404).json({ message: 'Obra não encontrada.' }); return; }

    let data = sanitizeObraPayload(req.body);

    // Lock: obra CONCLUIDA só pode ser alterada por ADMIN, e somente o status
    if (existing.status === 'CONCLUIDA') {
      if (req.user?.role !== Role.ADMIN) {
        res.status(403).json({ message: 'Obra concluída. Apenas administradores podem reabrir.' });
        return;
      }
      data = { status: data.status ?? existing.status };
    }

    // Auto-preenche dataConclusao na transição para CONCLUIDA (preserva se já existir)
    if (data.status === 'CONCLUIDA' && existing.status !== 'CONCLUIDA') {
      data.dataConclusao = existing.dataConclusao ?? new Date();
    }

    const obra = await prisma.obra.update({ where: { id: req.params.id }, data: data as never });
    res.json(obra);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erro ao atualizar obra.' });
  }
});

// ── DELETE /api/obras/:id ─────────────────────────────────────────────────────
router.delete('/:id', authorize([Role.ADMIN]), async (req: Request, res: Response): Promise<void> => {
  try {
    await prisma.obra.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch {
    res.status(500).json({ message: 'Erro ao excluir obra.' });
  }
});

export default router;
