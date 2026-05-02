import { Router, Request, Response } from 'express';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import path from 'path';
import fs from 'fs/promises';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middlewares/auth';

const router = Router();
router.use(authenticate);

const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';

const TIPO_OBRA_LABELS: Record<string, string> = {
  MOBILIDADE: 'Mobilidade', INFRAESTRUTURA: 'Infraestrutura',
  EDIFICACAO: 'Edificação', PAVIMENTACAO: 'Pavimentação', SANEAMENTO: 'Saneamento',
};
const STATUS_OBRA_LABELS: Record<string, string> = {
  PLANEJADA: 'Planejada', EM_LICITACAO: 'Em Licitação', EM_ANDAMENTO: 'Em Andamento',
  PARALISADA: 'Paralisada', CONCLUIDA: 'Concluída', CANCELADA: 'Cancelada',
};
const TIPO_MAN_LABELS: Record<string, string> = {
  CORRETIVA: 'Corretiva', PREVENTIVA: 'Preventiva',
  URGENTE: 'Urgente', EMERGENCIAL: 'Emergencial',
};
const STATUS_MAN_LABELS: Record<string, string> = {
  PENDENTE: 'Pendente', EM_ANDAMENTO: 'Em Andamento',
  CONCLUIDA: 'Concluída', CANCELADA: 'Cancelada',
};
const PRIO_LABELS: Record<string, string> = {
  BAIXA: 'Baixa', MEDIA: 'Média', ALTA: 'Alta', CRITICA: 'Crítica',
};

function fmtMoeda(v: unknown) {
  if (v === null || v === undefined) return '—';
  const n = typeof v === 'string' ? parseFloat(v) : Number(v);
  if (isNaN(n)) return '—';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtData(d: Date | string | null | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('pt-BR');
}

function aplicarFiltrosObra(query: Request['query']) {
  const { tipo, status, dataInicio, dataFim } = query;
  const where: Record<string, unknown> = {};
  if (tipo) where.tipo = tipo;
  if (status) where.status = status;
  if (dataInicio || dataFim) {
    const range: Record<string, Date> = {};
    if (dataInicio) range.gte = new Date(String(dataInicio));
    if (dataFim) range.lte = new Date(String(dataFim));
    where.createdAt = range;
  }
  return where;
}

function aplicarFiltrosManutencao(query: Request['query']) {
  const { tipo, status, prioridade, dataInicio, dataFim } = query;
  const where: Record<string, unknown> = {};
  if (tipo) where.tipo = tipo;
  if (status) where.status = status;
  if (prioridade) where.prioridade = prioridade;
  if (dataInicio || dataFim) {
    const range: Record<string, Date> = {};
    if (dataInicio) range.gte = new Date(String(dataInicio));
    if (dataFim) range.lte = new Date(String(dataFim));
    where.dataAbertura = range;
  }
  return where;
}

// ── Cabeçalho institucional do PDF ───────────────────────────────────────────
function drawHeader(doc: PDFKit.PDFDocument, titulo: string, filtros: string[]) {
  doc.fillColor('#0F2B46').fontSize(14).font('Helvetica-Bold')
    .text('PREFEITURA MUNICIPAL DE TERESINA', { align: 'center' });
  doc.fontSize(10).font('Helvetica')
    .text('SDU Sul — Superintendência de Desenvolvimento Urbano Sul', { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(16).font('Helvetica-Bold').fillColor('#0D8A72').text(titulo, { align: 'center' });
  doc.moveDown(0.3);
  doc.fontSize(9).font('Helvetica').fillColor('#666')
    .text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, { align: 'center' });
  if (filtros.length > 0) {
    doc.fontSize(9).fillColor('#666').text(`Filtros: ${filtros.join(' | ')}`, { align: 'center' });
  }
  doc.moveDown(0.8);
  doc.strokeColor('#0F2B46').lineWidth(1).moveTo(doc.page.margins.left, doc.y)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y).stroke();
  doc.moveDown(0.5);
  doc.fillColor('black');
}

function drawFooter(doc: PDFKit.PDFDocument) {
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    const bottom = doc.page.height - doc.page.margins.bottom + 15;
    doc.fontSize(8).fillColor('#888').font('Helvetica')
      .text(`Página ${i + 1} de ${range.count}`, doc.page.margins.left, bottom,
        { width: doc.page.width - doc.page.margins.left - doc.page.margins.right, align: 'center' });
  }
}

// ── GET /api/relatorios/obras/pdf ────────────────────────────────────────────
router.get('/obras/pdf', async (req: Request, res: Response): Promise<void> => {
  try {
    const where = aplicarFiltrosObra(req.query);
    const obras = await prisma.obra.findMany({
      where, orderBy: { createdAt: 'desc' },
      include: { responsavel: { select: { name: true } } },
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="relatorio-obras.pdf"');

    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 40, bufferPages: true });
    doc.pipe(res);

    const filtros: string[] = [];
    if (req.query.tipo) filtros.push(`Tipo: ${TIPO_OBRA_LABELS[String(req.query.tipo)] ?? req.query.tipo}`);
    if (req.query.status) filtros.push(`Status: ${STATUS_OBRA_LABELS[String(req.query.status)] ?? req.query.status}`);
    if (req.query.dataInicio) filtros.push(`De: ${fmtData(String(req.query.dataInicio))}`);
    if (req.query.dataFim) filtros.push(`Até: ${fmtData(String(req.query.dataFim))}`);

    drawHeader(doc, 'Relatório de Obras', filtros);

    // Tabela
    const cols = [
      { key: 'titulo', label: 'Título', width: 200 },
      { key: 'tipo', label: 'Tipo', width: 90 },
      { key: 'status', label: 'Status', width: 90 },
      { key: 'valor', label: 'Valor', width: 90 },
      { key: 'progresso', label: 'Progresso', width: 70 },
      { key: 'responsavel', label: 'Responsável', width: 160 },
    ];
    let y = doc.y;
    const startX = doc.page.margins.left;

    doc.font('Helvetica-Bold').fontSize(9).fillColor('white');
    doc.rect(startX, y, cols.reduce((a, c) => a + c.width, 0), 18).fill('#0F2B46');
    let x = startX + 4;
    cols.forEach(c => { doc.fillColor('white').text(c.label, x, y + 5, { width: c.width - 6 }); x += c.width; });
    y += 18;

    doc.font('Helvetica').fontSize(9).fillColor('black');
    let valorTotal = 0;
    for (const o of obras) {
      if (y > doc.page.height - 80) { doc.addPage(); y = doc.page.margins.top; }
      const row = {
        titulo: o.titulo,
        tipo: TIPO_OBRA_LABELS[o.tipo] ?? o.tipo,
        status: STATUS_OBRA_LABELS[o.status] ?? o.status,
        valor: fmtMoeda(o.valor),
        progresso: `${Math.round(o.percentualExecutado)}%`,
        responsavel: o.responsavel?.name ?? '—',
      };
      valorTotal += o.valor ? Number(o.valor) : 0;
      x = startX + 4;
      cols.forEach(c => {
        doc.fillColor('black').text(String(row[c.key as keyof typeof row]), x, y + 4, { width: c.width - 6, height: 14, ellipsis: true });
        x += c.width;
      });
      doc.strokeColor('#E5E7EB').lineWidth(0.5)
        .moveTo(startX, y + 18).lineTo(startX + cols.reduce((a, c) => a + c.width, 0), y + 18).stroke();
      y += 18;
    }

    // Totais
    doc.moveDown(1.5);
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F2B46');
    doc.text(`Total de obras: ${obras.length}`, startX, y + 20);
    doc.text(`Valor total: ${fmtMoeda(valorTotal)}`, startX, y + 36);

    drawFooter(doc);
    doc.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erro ao gerar PDF.' });
  }
});

// ── GET /api/relatorios/obras/xlsx ───────────────────────────────────────────
router.get('/obras/xlsx', async (req: Request, res: Response): Promise<void> => {
  try {
    const where = aplicarFiltrosObra(req.query);
    const obras = await prisma.obra.findMany({
      where, orderBy: { createdAt: 'desc' },
      include: { responsavel: { select: { name: true } } },
    });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Obras');

    ws.columns = [
      { header: 'Título', key: 'titulo', width: 40 },
      { header: 'Tipo', key: 'tipo', width: 18 },
      { header: 'Status', key: 'status', width: 18 },
      { header: 'Endereço', key: 'endereco', width: 35 },
      { header: 'Bairro', key: 'bairro', width: 20 },
      { header: 'Valor (R$)', key: 'valor', width: 18 },
      { header: '% Executado', key: 'percentual', width: 14 },
      { header: 'Início', key: 'dataInicio', width: 14 },
      { header: 'Previsão', key: 'previsaoFim', width: 14 },
      { header: 'Responsável', key: 'responsavel', width: 28 },
    ];
    ws.getRow(1).eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2B46' } };
      cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
      cell.alignment = { vertical: 'middle' };
    });

    let valorTotal = 0;
    obras.forEach(o => {
      const v = o.valor ? Number(o.valor) : 0;
      valorTotal += v;
      ws.addRow({
        titulo: o.titulo,
        tipo: TIPO_OBRA_LABELS[o.tipo] ?? o.tipo,
        status: STATUS_OBRA_LABELS[o.status] ?? o.status,
        endereco: o.endereco ?? '',
        bairro: o.bairro ?? '',
        valor: v,
        percentual: o.percentualExecutado,
        dataInicio: o.dataInicio ? new Date(o.dataInicio) : null,
        previsaoFim: o.previsaoFim ? new Date(o.previsaoFim) : null,
        responsavel: o.responsavel?.name ?? '',
      });
    });
    ws.getColumn('valor').numFmt = '"R$" #,##0.00';
    ws.getColumn('percentual').numFmt = '0.0"%"';
    ws.getColumn('dataInicio').numFmt = 'dd/mm/yyyy';
    ws.getColumn('previsaoFim').numFmt = 'dd/mm/yyyy';

    const totalRow = ws.addRow({ titulo: 'TOTAL', valor: valorTotal });
    totalRow.font = { bold: true };
    totalRow.getCell('valor').numFmt = '"R$" #,##0.00';

    // Aba Resumo
    const resumo = wb.addWorksheet('Resumo');
    resumo.addRow(['Totais por Tipo']).font = { bold: true, size: 12 };
    Object.keys(TIPO_OBRA_LABELS).forEach(k => {
      const qtd = obras.filter(o => o.tipo === k).length;
      resumo.addRow([TIPO_OBRA_LABELS[k], qtd]);
    });
    resumo.addRow([]);
    resumo.addRow(['Totais por Status']).font = { bold: true, size: 12 };
    Object.keys(STATUS_OBRA_LABELS).forEach(k => {
      const qtd = obras.filter(o => o.status === k).length;
      resumo.addRow([STATUS_OBRA_LABELS[k], qtd]);
    });
    resumo.columns = [{ width: 30 }, { width: 15 }];

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="relatorio-obras.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erro ao gerar Excel.' });
  }
});

// ── GET /api/relatorios/manutencoes/pdf ──────────────────────────────────────
router.get('/manutencoes/pdf', async (req: Request, res: Response): Promise<void> => {
  try {
    const where = aplicarFiltrosManutencao(req.query);
    const manuts = await prisma.manutencao.findMany({
      where, orderBy: { dataAbertura: 'desc' },
      include: { responsavel: { select: { name: true } } },
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="relatorio-manutencoes.pdf"');

    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 40, bufferPages: true });
    doc.pipe(res);

    const filtros: string[] = [];
    if (req.query.tipo) filtros.push(`Tipo: ${TIPO_MAN_LABELS[String(req.query.tipo)] ?? req.query.tipo}`);
    if (req.query.status) filtros.push(`Status: ${STATUS_MAN_LABELS[String(req.query.status)] ?? req.query.status}`);
    if (req.query.prioridade) filtros.push(`Prioridade: ${PRIO_LABELS[String(req.query.prioridade)] ?? req.query.prioridade}`);

    drawHeader(doc, 'Relatório de Manutenções', filtros);

    const cols = [
      { key: 'titulo', label: 'Título', width: 220 },
      { key: 'tipo', label: 'Tipo', width: 90 },
      { key: 'prioridade', label: 'Prioridade', width: 80 },
      { key: 'status', label: 'Status', width: 100 },
      { key: 'abertura', label: 'Abertura', width: 80 },
      { key: 'responsavel', label: 'Responsável', width: 130 },
    ];
    let y = doc.y;
    const startX = doc.page.margins.left;

    doc.font('Helvetica-Bold').fontSize(9);
    doc.rect(startX, y, cols.reduce((a, c) => a + c.width, 0), 18).fill('#0F2B46');
    let x = startX + 4;
    cols.forEach(c => { doc.fillColor('white').text(c.label, x, y + 5, { width: c.width - 6 }); x += c.width; });
    y += 18;

    doc.font('Helvetica').fontSize(9);
    for (const m of manuts) {
      if (y > doc.page.height - 80) { doc.addPage(); y = doc.page.margins.top; }
      const row = {
        titulo: m.titulo,
        tipo: TIPO_MAN_LABELS[m.tipo] ?? m.tipo,
        prioridade: PRIO_LABELS[m.prioridade] ?? m.prioridade,
        status: STATUS_MAN_LABELS[m.status] ?? m.status,
        abertura: fmtData(m.dataAbertura),
        responsavel: m.responsavel?.name ?? '—',
      };
      x = startX + 4;
      cols.forEach(c => {
        doc.fillColor('black').text(String(row[c.key as keyof typeof row]), x, y + 4, { width: c.width - 6, height: 14, ellipsis: true });
        x += c.width;
      });
      doc.strokeColor('#E5E7EB').lineWidth(0.5)
        .moveTo(startX, y + 18).lineTo(startX + cols.reduce((a, c) => a + c.width, 0), y + 18).stroke();
      y += 18;
    }

    doc.moveDown(1.5);
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F2B46');
    doc.text(`Total de manutenções: ${manuts.length}`, startX, y + 20);

    drawFooter(doc);
    doc.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erro ao gerar PDF.' });
  }
});

// ── GET /api/relatorios/manutencoes/xlsx ─────────────────────────────────────
router.get('/manutencoes/xlsx', async (req: Request, res: Response): Promise<void> => {
  try {
    const where = aplicarFiltrosManutencao(req.query);
    const manuts = await prisma.manutencao.findMany({
      where, orderBy: { dataAbertura: 'desc' },
      include: { responsavel: { select: { name: true } } },
    });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Manutenções');
    ws.columns = [
      { header: 'Título', key: 'titulo', width: 40 },
      { header: 'Tipo', key: 'tipo', width: 18 },
      { header: 'Prioridade', key: 'prioridade', width: 14 },
      { header: 'Status', key: 'status', width: 18 },
      { header: 'Endereço', key: 'endereco', width: 35 },
      { header: 'Bairro', key: 'bairro', width: 20 },
      { header: 'Abertura', key: 'abertura', width: 14 },
      { header: 'Conclusão', key: 'conclusao', width: 14 },
      { header: 'Responsável', key: 'responsavel', width: 28 },
    ];
    ws.getRow(1).eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2B46' } };
      cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
    });
    manuts.forEach(m => {
      ws.addRow({
        titulo: m.titulo,
        tipo: TIPO_MAN_LABELS[m.tipo] ?? m.tipo,
        prioridade: PRIO_LABELS[m.prioridade] ?? m.prioridade,
        status: STATUS_MAN_LABELS[m.status] ?? m.status,
        endereco: m.endereco ?? '',
        bairro: m.bairro ?? '',
        abertura: m.dataAbertura ? new Date(m.dataAbertura) : null,
        conclusao: m.dataConclusao ? new Date(m.dataConclusao) : null,
        responsavel: m.responsavel?.name ?? '',
      });
    });
    ws.getColumn('abertura').numFmt = 'dd/mm/yyyy';
    ws.getColumn('conclusao').numFmt = 'dd/mm/yyyy';

    const totalRow = ws.addRow({ titulo: `TOTAL: ${manuts.length} manutenções` });
    totalRow.font = { bold: true };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="relatorio-manutencoes.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erro ao gerar Excel.' });
  }
});

// ── GET /api/relatorios/diario/:obraId/pdf ───────────────────────────────────
router.get('/diario/:obraId/pdf', async (req: Request, res: Response): Promise<void> => {
  try {
    const { obraId } = req.params;
    const obra = await prisma.obra.findUnique({ where: { id: obraId } });
    if (!obra) { res.status(404).json({ message: 'Obra não encontrada.' }); return; }

    const registros = await prisma.diario.findMany({
      where: { obraId },
      orderBy: { data: 'desc' },
      include: { fiscal: { select: { name: true, email: true } } },
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="diario-${obraId}.pdf"`);

    const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true });
    doc.pipe(res);

    // Capa
    doc.fillColor('#0F2B46').fontSize(20).font('Helvetica-Bold')
      .text('DIÁRIO DE OBRAS', { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(11).font('Helvetica').fillColor('#666')
      .text('Prefeitura Municipal de Teresina — SDU Sul', { align: 'center' });
    doc.moveDown(2);
    doc.fontSize(16).font('Helvetica-Bold').fillColor('#0D8A72').text(obra.titulo, { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(10).font('Helvetica').fillColor('black');
    if (registros.length > 0) {
      const primeira = registros[registros.length - 1].data;
      const ultima = registros[0].data;
      doc.text(`Período: ${fmtData(primeira)} a ${fmtData(ultima)}`, { align: 'center' });
    }
    doc.text(`Total de registros: ${registros.length}`, { align: 'center' });
    doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, { align: 'center' });

    // Registros
    for (const r of registros) {
      doc.addPage();
      doc.fillColor('#0F2B46').fontSize(13).font('Helvetica-Bold')
        .text(fmtData(r.data), { continued: true })
        .fillColor('#666').font('Helvetica').fontSize(10)
        .text(`   Fiscal: ${r.fiscal?.name ?? '—'}${r.clima ? `   Clima: ${r.clima}` : ''}`);
      doc.moveDown(0.5);
      doc.strokeColor('#0D8A72').lineWidth(1)
        .moveTo(doc.page.margins.left, doc.y).lineTo(doc.page.width - doc.page.margins.right, doc.y).stroke();
      doc.moveDown(0.5);

      doc.fillColor('black').fontSize(10).font('Helvetica').text(r.descricao, { align: 'justify' });

      if (r.atividades.length > 0) {
        doc.moveDown(0.5);
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F2B46').text('Atividades realizadas:');
        doc.font('Helvetica').fontSize(10).fillColor('black');
        r.atividades.forEach(a => doc.text(`• ${a}`, { indent: 10 }));
      }

      if (r.observacoes) {
        doc.moveDown(0.5);
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F2B46').text('Observações:');
        doc.font('Helvetica').fontSize(10).fillColor('black').text(r.observacoes);
      }

      // Fotos (miniaturas, 3 por linha)
      if (r.fotos.length > 0) {
        doc.moveDown(0.8);
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F2B46').text(`Fotos (${r.fotos.length}):`);
        doc.moveDown(0.3);
        const maxW = 150;
        const gap = 10;
        const startX = doc.page.margins.left;
        let colX = startX;
        let rowY = doc.y;
        let coluna = 0;
        for (const url of r.fotos) {
          const rel = url.replace(/^\/uploads\//, '');
          const abs = path.resolve(UPLOAD_DIR, rel);
          try {
            await fs.access(abs);
            if (rowY + maxW > doc.page.height - doc.page.margins.bottom - 20) {
              doc.addPage();
              rowY = doc.page.margins.top;
              colX = startX; coluna = 0;
            }
            doc.image(abs, colX, rowY, { fit: [maxW, maxW] });
          } catch { /* foto inexistente, pula */ }
          coluna++;
          if (coluna >= 3) {
            coluna = 0; colX = startX; rowY += maxW + gap;
          } else {
            colX += maxW + gap;
          }
        }
      }
    }

    drawFooter(doc);
    doc.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erro ao gerar PDF do diário.' });
  }
});

export default router;
