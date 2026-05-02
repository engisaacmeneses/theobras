import { Router, Request, Response } from 'express';
import multer from 'multer';
import ExcelJS from 'exceljs';
import Anthropic from '@anthropic-ai/sdk';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router({ mergeParams: true });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

router.use(authenticate);

// ── GET /api/obras/:obraId/planilha ──────────────────────────────────────────
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const itens = await prisma.planilhaItem.findMany({
      where: { obraId: req.params.obraId },
      orderBy: { ordem: 'asc' },
    });
    res.json(itens);
  } catch {
    res.status(500).json({ message: 'Erro ao listar planilha.' });
  }
});

// ── DELETE /api/obras/:obraId/planilha — limpa toda a planilha ───────────────
router.delete('/', authorize([Role.ADMIN, Role.GESTOR, Role.FISCAL]), async (req: Request, res: Response): Promise<void> => {
  try {
    await prisma.planilhaItem.deleteMany({ where: { obraId: req.params.obraId } });
    res.status(204).send();
  } catch {
    res.status(500).json({ message: 'Erro ao limpar planilha.' });
  }
});

// ── Helpers de parsing ──────────────────────────────────────────────────────
function calcularNivel(codigo: string): number {
  return codigo.split('.').filter(Boolean).length;
}

function parseNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number' && !isNaN(v)) return v;
  const s = String(v).replace(/\./g, '').replace(',', '.').replace(/[^\d.\-]/g, '');
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}

// Converte XLSX para texto CSV-like que cabe melhor no prompt
async function xlsxToText(buffer: Buffer): Promise<string> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as never);
  const linhas: string[] = [];
  wb.worksheets.forEach((ws) => {
    ws.eachRow((row) => {
      const vals: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell) => {
        const v = cell.value;
        if (v === null || v === undefined) { vals.push(''); return; }
        if (typeof v === 'object' && 'result' in (v as object)) {
          vals.push(String((v as { result: unknown }).result ?? ''));
        } else {
          vals.push(String(v));
        }
      });
      linhas.push(vals.join('\t'));
    });
  });
  return linhas.join('\n');
}

// Tenta baixar de uma URL pública (Google Sheets ou Drive)
async function baixarDeUrl(url: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
  // Google Sheets — converte para export CSV
  const sheetsMatch = url.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/);
  if (sheetsMatch) {
    const id = sheetsMatch[1];
    const csvUrl = `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`;
    const r = await fetch(csvUrl);
    if (!r.ok) throw new Error(`Sheets retornou ${r.status}`);
    return { buffer: Buffer.from(await r.arrayBuffer()), mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  }
  // Google Drive — tenta link de download direto
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (driveMatch) {
    const id = driveMatch[1];
    const dlUrl = `https://drive.google.com/uc?export=download&id=${id}`;
    const r = await fetch(dlUrl);
    if (!r.ok) throw new Error(`Drive retornou ${r.status}`);
    const ct = r.headers.get('content-type') ?? 'application/octet-stream';
    return { buffer: Buffer.from(await r.arrayBuffer()), mimeType: ct };
  }
  // URL genérica
  const r = await fetch(url);
  if (!r.ok) throw new Error(`URL retornou ${r.status}`);
  return { buffer: Buffer.from(await r.arrayBuffer()), mimeType: r.headers.get('content-type') ?? 'application/octet-stream' };
}

// ── Schema da extração via IA ────────────────────────────────────────────────
const SYSTEM_PROMPT = `Você é um assistente especializado em extração de planilhas orçamentárias de obras públicas (BM - Boletim de Medição, Planilha de Quantidades, Orçamento Contratado, etc).

Sua tarefa: ANALISAR a planilha fornecida e EXTRAIR todos os itens em formato estruturado, preservando a hierarquia.

Estrutura típica:
- Item: código hierárquico ex "1", "1.2", "1.2.1", "1.2.1.1.1"
- Discriminação: descrição do serviço
- Unid.: unidade (m², m³, un, kg, t, m, M3XKM, KG, UN, etc.)
- Qtde: quantidade
- Preço Unitário (R$): valor unitário
- Preço Total (R$): valor total

Regras CRÍTICAS:
1. EXTRAIA TODOS OS ITENS, sem omitir nenhum. Inclua etapas/grupos (ex: "1 ETAPA 1", "1.2 CANTEIROS DE OBRAS") e itens folha (com quantidade e preço unitário).
2. Para itens de grupo/etapa (sem unidade ou quantidade), defina isGrupo=true, deixe unidade="", quantidade=null, precoUnitario=null, e use o precoTotal somado da seção.
3. Para itens folha (com qtde e PU): isGrupo=false, preencha todos os campos numéricos.
4. Valores monetários: apenas o número, sem "R$" nem milhares (ex: "R$ 1.234.567,89" → 1234567.89).
5. Quantidades em ponto decimal (ex: "21.000,00" → 21000).
6. Mantenha a ORDEM original (campo "ordem" sequencial 1, 2, 3...).
7. Ignore colunas de medição/evolução (Acum. Anterior, Período, Acum. Incluindo Período) — extraia apenas o orçamento contratado.
8. Códigos preserve EXATAMENTE como no documento (incluindo todos os pontos).

Devolva SOMENTE o objeto JSON conforme o schema.`;

const EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    itens: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          codigo:        { type: 'string' },
          discriminacao: { type: 'string' },
          unidade:       { type: 'string', description: '"" se for grupo' },
          quantidade:    { anyOf: [{ type: 'number' }, { type: 'null' }] },
          precoUnitario: { anyOf: [{ type: 'number' }, { type: 'null' }] },
          precoTotal:    { type: 'number' },
          isGrupo:       { type: 'boolean' },
          ordem:         { type: 'integer' },
        },
        required: ['codigo', 'discriminacao', 'unidade', 'quantidade', 'precoUnitario', 'precoTotal', 'isGrupo', 'ordem'],
        additionalProperties: false,
      },
    },
    totalItens: { type: 'integer' },
    avisos:     { type: 'array', items: { type: 'string' } },
  },
  required: ['itens', 'totalItens', 'avisos'],
  additionalProperties: false,
};

// ── POST /api/obras/:obraId/planilha/extrair-ia ──────────────────────────────
router.post(
  '/extrair-ia',
  authorize([Role.ADMIN, Role.GESTOR, Role.FISCAL]),
  upload.single('arquivo'),
  async (req: Request, res: Response): Promise<void> => {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      res.status(503).json({ message: 'Recurso de IA não configurado. Defina ANTHROPIC_API_KEY no servidor.' });
      return;
    }

    const obraId = req.params.obraId;
    const url = (req.body?.url as string | undefined)?.trim();

    let buffer: Buffer | null = null;
    let mimeType: string | null = null;
    let fileName = '';

    try {
      if (req.file) {
        buffer = req.file.buffer;
        mimeType = req.file.mimetype;
        fileName = req.file.originalname;
      } else if (url) {
        const dl = await baixarDeUrl(url);
        if (!dl) { res.status(400).json({ message: 'URL não suportada.' }); return; }
        buffer = dl.buffer;
        mimeType = dl.mimeType;
        fileName = url;
      } else {
        res.status(400).json({ message: 'Envie um arquivo ou informe uma URL.' });
        return;
      }

      const isExcel = mimeType?.includes('sheet') || fileName.match(/\.xlsx?$/i);
      const isPdf = mimeType === 'application/pdf' || fileName.match(/\.pdf$/i);

      const client = new Anthropic({ apiKey });
      type Block = Anthropic.Messages.ContentBlockParam;
      const userBlocks: Block[] = [];

      if (isExcel) {
        // Pré-processa e envia como texto
        const texto = await xlsxToText(buffer);
        userBlocks.push({ type: 'text', text: `Conteúdo da planilha (TSV):\n\n${texto}` });
      } else if (isPdf) {
        userBlocks.push({
          type: 'document',
          source: { type: 'base64', media_type: 'application/pdf', data: buffer.toString('base64') },
          title: fileName,
        });
      } else {
        res.status(400).json({ message: 'Formato não suportado. Use PDF ou Excel.' });
        return;
      }

      userBlocks.push({
        type: 'text',
        text: 'Extraia TODOS os itens da planilha orçamentária acima, preservando a hierarquia (etapas/grupos com isGrupo=true, itens folha com quantidade e preço). Mantenha a ordem original. Respeite o schema rigorosamente.',
      });

      // Streaming é obrigatório para requests longos (>10 min) na SDK Anthropic
      const message = await client.messages.stream({
        model: 'claude-opus-4-6',
        max_tokens: 32000,
        thinking: { type: 'adaptive' },
        system: [
          { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
        ],
        output_config: {
          format: { type: 'json_schema', schema: EXTRACT_SCHEMA },
        },
        messages: [{ role: 'user', content: userBlocks }],
      }).finalMessage();

      const textBlock = message.content.find((b) => b.type === 'text');
      if (!textBlock || textBlock.type !== 'text') {
        console.error('[planilha] sem text block. stop_reason=', message.stop_reason, 'content types=', message.content.map((b) => b.type));
        res.status(500).json({ message: 'A IA não retornou texto.', stop_reason: message.stop_reason });
        return;
      }

      const rawText = textBlock.text;
      console.log('[planilha] stop_reason=', message.stop_reason, 'len=', rawText.length, 'tokens out=', message.usage.output_tokens);

      // Tenta parse direto; se falhar, extrai entre primeiro { e último }
      let extraido: { itens: Array<Record<string, unknown>>; avisos?: string[] };
      try {
        extraido = JSON.parse(rawText);
      } catch {
        const inicio = rawText.indexOf('{');
        const fim = rawText.lastIndexOf('}');
        if (inicio < 0 || fim < 0 || fim < inicio) {
          console.error('[planilha] JSON inválido — preview:', rawText.slice(0, 800));
          res.status(500).json({
            message: message.stop_reason === 'max_tokens'
              ? 'A planilha é muito grande para processar de uma vez. Tente dividir em partes ou enviar em formato Excel (mais compacto).'
              : 'IA retornou JSON inválido.',
            stop_reason: message.stop_reason,
            preview: rawText.slice(0, 500),
          });
          return;
        }
        try {
          extraido = JSON.parse(rawText.slice(inicio, fim + 1));
          console.log('[planilha] JSON recuperado de bloco extraído.');
        } catch {
          console.error('[planilha] JSON inválido após recovery — preview:', rawText.slice(0, 800));
          res.status(500).json({
            message: message.stop_reason === 'max_tokens'
              ? 'A planilha é muito grande para processar. Tente enviar como Excel ou dividir o arquivo.'
              : 'IA retornou JSON inválido.',
            stop_reason: message.stop_reason,
            preview: rawText.slice(0, 500),
          });
          return;
        }
      }

      if (!Array.isArray(extraido.itens) || extraido.itens.length === 0) {
        res.status(422).json({ message: 'A IA não identificou itens na planilha.' });
        return;
      }

      // Limpa planilha antiga e cria nova em lote
      await prisma.$transaction([
        prisma.planilhaItem.deleteMany({ where: { obraId } }),
        prisma.planilhaItem.createMany({
          data: extraido.itens.map((it) => ({
            obraId,
            codigo:        String(it.codigo ?? ''),
            nivel:         calcularNivel(String(it.codigo ?? '')),
            discriminacao: String(it.discriminacao ?? ''),
            unidade:       it.unidade ? String(it.unidade) : null,
            quantidade:    parseNum(it.quantidade),
            precoUnitario: parseNum(it.precoUnitario),
            precoTotal:    parseNum(it.precoTotal) ?? 0,
            isGrupo:       Boolean(it.isGrupo),
            ordem:         Number(it.ordem) || 0,
          })),
        }),
      ]);

      res.json({
        importados: extraido.itens.length,
        avisos: extraido.avisos ?? [],
        usage: {
          input: message.usage.input_tokens,
          output: message.usage.output_tokens,
          cacheRead: message.usage.cache_read_input_tokens,
          cacheWrite: message.usage.cache_creation_input_tokens,
        },
      });
    } catch (err: unknown) {
      console.error('[planilha extrair-ia]', err);
      const e = err as { status?: number; message?: string; error?: { error?: { message?: string } } };
      if (e.status === 401) {
        res.status(503).json({ message: 'Chave da API Anthropic inválida.' });
        return;
      }
      if (e.status === 429) {
        res.status(429).json({ message: 'Limite de uso da IA atingido. Aguarde e tente novamente.' });
        return;
      }
      const anthropicMsg = e.error?.error?.message ?? '';
      if (anthropicMsg.toLowerCase().includes('credit balance')) {
        res.status(402).json({ message: 'Conta Anthropic sem créditos.' });
        return;
      }
      if (anthropicMsg) {
        res.status(500).json({ message: `IA retornou erro: ${anthropicMsg}` });
        return;
      }
      res.status(500).json({ message: e.message || 'Erro ao extrair planilha com IA.' });
    }
  }
);

export default router;
