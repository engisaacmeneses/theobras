import { Router, Request, Response } from 'express';
import multer from 'multer';
import Anthropic from '@anthropic-ai/sdk';
import { Role } from '@prisma/client';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

router.use(authenticate);

// ── Schema dos campos extraíveis ────────────────────────────────────────────
// Ficam separados do system prompt para que o JSON seja idêntico em todas as
// requisições — preserva o cache do prefixo.
const SYSTEM_PROMPT = `Você é um assistente especializado em extração de dados de documentos da administração pública municipal (contratos administrativos, ordens de serviço, termos aditivos, atas e relatórios de licitação, publicações em DOM/DOU, etc.).

Sua tarefa é ANALISAR os documentos enviados e EXTRAIR todos os dados possíveis para preencher um cadastro no sistema TheObras (SDU Sul — Prefeitura Municipal de Teresina).

Regras CRÍTICAS:
1. Extraia APENAS o que estiver explicitamente escrito nos documentos. Nunca invente, deduza ou estime.
2. Para qualquer campo que não conste nos documentos, retorne string vazia "" (para strings, enums e datas), null (para números) ou false (para booleans).
3. Datas devem ser convertidas ao formato ISO YYYY-MM-DD (ex: "15 de março de 2024" → "2024-03-15").
4. Valores monetários devem ser apenas o número, sem "R$" nem separadores de milhar (ex: "R$ 1.234.567,89" → 1234567.89).
5. Para enums, use APENAS um dos valores válidos listados no schema.
6. Use bom senso para identificar a empresa contratada como "primeiraColocada" (geralmente é a vencedora citada no contrato).
7. O "objeto" do contrato costuma ter uma cláusula explícita "DO OBJETO" — use-a literalmente.
8. Extraia o resumo da obra para o campo "titulo" de forma sucinta e descritiva (até 100 caracteres).
9. NUNCA inclua dados pessoais sensíveis (CPFs, RGs) nos campos extraídos.

DETECÇÃO DE TIPO DE DOCUMENTO:
- Defina "tipoDocumento" como "ADITIVO" se o documento é TERMO ADITIVO, APOSTILAMENTO, REAJUSTE ou REEQUILIBRIO ECONÔMICO-FINANCEIRO de um contrato já existente (títulos como "TERMO DE ADITAMENTO", "1º TERMO ADITIVO", "ADITIVO DE PRAZO").
- Defina "tipoDocumento" como "OBRA" para contratos principais, ordens de serviço, editais e relatórios de licitação.
- Se houver múltiplos documentos misturados ou dúvida, use "OBRA".

QUANDO tipoDocumento = "ADITIVO":
- Preencha os campos aditivo* (aditivoTipo, aditivoNumero, aditivoData, aditivoValor, aditivoPrazoDias, aditivoJustificativa).
- aditivoTipo:
  * ADITIVO_PRAZO — acrescenta/reduz SÓ prazo
  * ADITIVO_VALOR — altera SÓ valor
  * ADITIVO_MISTO — altera prazo E valor
  * REAJUSTE — reajuste por índice (IPCA, INCC, etc)
  * REEQUILIBRIO — reequilíbrio econômico-financeiro
  * APOSTILAMENTO — apostilamento
- aditivoPrazoDias = NÚMERO DE DIAS ACRESCIDOS (positivo) ou reduzidos (negativo), NÃO a nova data de vigência.
- aditivoValor = VALOR ACRESCIDO (positivo) ou suprimido (negativo), NÃO o novo valor total.
- aditivoData = data de assinatura do termo aditivo.
- aditivoJustificativa = resumo da motivação do aditivo.

Devolva o resultado SOMENTE como objeto JSON conforme o schema fornecido.`;

// Schema dos campos que aceitamos extrair
// Strings planas (retornam "" se vazio), enums com "" aceito, números nullable (null se vazio).
// Mantemos nullable só nos números (onde 0 seria ambíguo) — 5 campos unionados, dentro do limite.
const str  = (description?: string) => ({ type: 'string', ...(description ? { description } : {}) });
const nnum = () => ({ anyOf: [{ type: 'number' }, { type: 'null' }] });
const enm  = (values: string[]) => ({ type: 'string', enum: ['', ...values] });

const EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    titulo:               str('Título resumido da obra (até 100 caracteres). Use "" se não identificado.'),
    descricao:            str('Descrição detalhada do escopo. Use "" se não identificado.'),
    tipo:                 enm(['MOBILIDADE', 'INFRAESTRUTURA', 'EDIFICACAO', 'PAVIMENTACAO', 'SANEAMENTO']),
    endereco:             str(),
    bairro:               str(),

    processoSei:           str(),
    tipoLicitacao:         enm(['CONCORRENCIA', 'TOMADA_PRECOS', 'CONVITE', 'PREGAO_ELETRONICO', 'PREGAO_PRESENCIAL', 'DISPENSA', 'INEXIGIBILIDADE', 'RDC', 'CREDENCIAMENTO']),
    dataBaseLicitacao:     str('YYYY-MM-DD ou ""'),
    dataHomologacao:       str('YYYY-MM-DD ou ""'),
    primeiraColocada:      str('Empresa vencedora (nome ou razão social). "" se não identificado.'),
    valorPrimeiraColocada: nnum(),
    segundaColocada:       str(),
    valorSegundaColocada:  nnum(),
    terceiraColocada:      str(),
    valorTerceiraColocada: nnum(),

    numeroContrato:        str(),
    categoriaContrato:     enm(['OBRA', 'SERVICO_ENGENHARIA', 'SERVICO_COMUM', 'FORNECIMENTO', 'LOCACAO', 'OUTROS']),
    objetoContrato:        str(),
    dataAssinatura:        str('YYYY-MM-DD ou ""'),
    vigenciaContrato:      str('YYYY-MM-DD (data final) ou ""'),
    statusContrato:        enm(['PROPOSTA', 'ASSINADO', 'EM_EXECUCAO', 'SUSPENSO', 'RESCINDIDO', 'CONCLUIDO']),
    fiscalContrato:        str(),
    gestorContrato:        str(),

    licencaAmbiental:        { type: 'boolean', description: 'true se documentos mencionam licença ambiental; false caso contrário' },
    numeroLicencaAmbiental:  str(),
    validadeLicencaAmb:      str('YYYY-MM-DD ou ""'),
    orgaoLicenciadorAmb:     str(),

    valorContratado:         nnum(),
    fonteRecursosCodigo:     str(),
    fonteRecursosDescricao:  str(),
    valorContrapartida:      nnum(),
    fonteContrapartida:      str(),

    dataInicio:           str('YYYY-MM-DD — data de início efetivo (Ordem de Serviço). "" se não identificado.'),
    previsaoFim:          str('YYYY-MM-DD ou ""'),

    // ── Detecção e dados do aditivo (preencher aditivo* só quando tipoDocumento = "ADITIVO") ──
    tipoDocumento:         enm(['OBRA', 'ADITIVO']),
    aditivoTipo:           enm(['ADITIVO_PRAZO', 'ADITIVO_VALOR', 'ADITIVO_MISTO', 'REAJUSTE', 'REEQUILIBRIO', 'APOSTILAMENTO']),
    aditivoNumero:         str('Ex: "1º Termo Aditivo" → "1"'),
    aditivoData:           str('YYYY-MM-DD (data de assinatura do aditivo) ou ""'),
    aditivoValor:          nnum(),
    aditivoPrazoDias:      nnum(),
    aditivoJustificativa:  str(),

    _avisos: {
      type: 'array',
      items: { type: 'string' },
      description: 'Observações importantes sobre a extração (ex: ambiguidades, campos com baixa confiança). Use [] se nenhum aviso.',
    },
  },
  // Todos os campos são obrigatórios; cada um aceita null se não estiver nos documentos.
  // Isso mantém o schema dentro do limite de 24 parâmetros opcionais da Anthropic.
  required: [
    'titulo', 'descricao', 'tipo', 'endereco', 'bairro',
    'processoSei', 'tipoLicitacao', 'dataBaseLicitacao', 'dataHomologacao',
    'primeiraColocada', 'valorPrimeiraColocada',
    'segundaColocada',  'valorSegundaColocada',
    'terceiraColocada', 'valorTerceiraColocada',
    'numeroContrato', 'categoriaContrato', 'objetoContrato',
    'dataAssinatura', 'vigenciaContrato', 'statusContrato',
    'fiscalContrato', 'gestorContrato',
    'licencaAmbiental', 'numeroLicencaAmbiental', 'validadeLicencaAmb', 'orgaoLicenciadorAmb',
    'valorContratado', 'fonteRecursosCodigo', 'fonteRecursosDescricao',
    'valorContrapartida', 'fonteContrapartida',
    'dataInicio', 'previsaoFim',
    'tipoDocumento', 'aditivoTipo', 'aditivoNumero', 'aditivoData',
    'aditivoValor', 'aditivoPrazoDias', 'aditivoJustificativa',
    '_avisos',
  ],
  additionalProperties: false,
};

// ── POST /api/obras/extrair-ia ──────────────────────────────────────────────
router.post(
  '/extrair-ia',
  authorize([Role.ADMIN, Role.GESTOR, Role.FISCAL]),
  upload.array('arquivos', 10),
  async (req: Request, res: Response): Promise<void> => {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      res.status(503).json({ message: 'Recurso de IA não configurado. Defina ANTHROPIC_API_KEY no servidor.' });
      return;
    }

    const arquivos = (req.files as Express.Multer.File[]) ?? [];
    if (arquivos.length === 0) {
      res.status(400).json({ message: 'Envie ao menos um arquivo (PDF ou imagem).' });
      return;
    }

    try {
      const client = new Anthropic({ apiKey });

      // Monta blocos de documento (PDFs nativos) + imagens
      type Block = Anthropic.Messages.ContentBlockParam;
      const docBlocks: Block[] = arquivos.map((f) => {
        const b64 = f.buffer.toString('base64');
        if (f.mimetype === 'application/pdf') {
          return {
            type: 'document',
            source: { type: 'base64', media_type: 'application/pdf', data: b64 },
            title: f.originalname,
          };
        }
        // imagens
        const allowedImg = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
        const mt = allowedImg.includes(f.mimetype as never) ? (f.mimetype as typeof allowedImg[number]) : 'image/jpeg';
        return {
          type: 'image',
          source: { type: 'base64', media_type: mt, data: b64 },
        };
      });

      const message = await client.messages.create({
        model: 'claude-opus-4-6',
        max_tokens: 16000,
        thinking: { type: 'adaptive' },
        // Cache do system prompt — é estável entre requisições e economiza ~90% do custo de input.
        system: [
          { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
        ],
        // Constrange a saída a JSON válido conforme o schema.
        output_config: {
          format: { type: 'json_schema', schema: EXTRACT_SCHEMA },
        },
        messages: [
          {
            role: 'user',
            content: [
              ...docBlocks,
              { type: 'text', text: 'Extraia os dados da obra a partir dos documentos acima. Para campos não encontrados, retorne null. Respeite o schema rigorosamente.' },
            ],
          },
        ],
      });

      // Localiza o primeiro bloco de texto e parseia o JSON
      const textBlock = message.content.find((b) => b.type === 'text');
      if (!textBlock || textBlock.type !== 'text') {
        res.status(500).json({ message: 'A IA não retornou JSON.' });
        return;
      }

      let extraido: Record<string, unknown>;
      try {
        extraido = JSON.parse(textBlock.text);
      } catch {
        res.status(500).json({ message: 'IA retornou JSON inválido.', raw: textBlock.text });
        return;
      }

      const avisos = Array.isArray(extraido._avisos) ? extraido._avisos : [];
      delete extraido._avisos;

      // Conta quantos campos foram preenchidos (não-null) para feedback ao usuário
      const camposPreenchidos = Object.entries(extraido).filter(([, v]) => v !== null && v !== '' && v !== undefined).length;

      res.json({
        dados: extraido,
        camposPreenchidos,
        avisos,
        usage: {
          input: message.usage.input_tokens,
          output: message.usage.output_tokens,
          cacheRead: message.usage.cache_read_input_tokens,
          cacheWrite: message.usage.cache_creation_input_tokens,
        },
      });
    } catch (err: unknown) {
      console.error('[extrair-ia]', err);
      const e = err as { status?: number; message?: string; error?: { error?: { message?: string } } };
      if (e.status === 401) {
        res.status(503).json({ message: 'Chave da API Anthropic inválida.' });
        return;
      }
      if (e.status === 429) {
        res.status(429).json({ message: 'Limite de uso da IA atingido. Aguarde e tente novamente.' });
        return;
      }
      // Erros 400 da Anthropic (billing, schema inválido, etc.) vêm com mensagem legível aninhada
      const anthropicMsg = e.error?.error?.message ?? '';
      if (anthropicMsg.toLowerCase().includes('credit balance')) {
        res.status(402).json({ message: 'Conta Anthropic sem créditos. Adicione créditos em https://console.anthropic.com/settings/billing.' });
        return;
      }
      if (anthropicMsg) {
        res.status(500).json({ message: `IA retornou erro: ${anthropicMsg}` });
        return;
      }
      res.status(500).json({ message: 'Erro ao extrair dados com IA. Verifique os logs do servidor.' });
    }
  }
);

export default router;
