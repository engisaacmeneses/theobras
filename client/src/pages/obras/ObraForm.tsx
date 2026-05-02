import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, MapPin, FileText, Building2, DollarSign, Leaf, Loader2, Lock } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';
import LocationPicker from '../../components/obras/LocationPicker';
import AnexosSection from '../../components/obras/AnexosSection';
import AditivosSection from '../../components/obras/AditivosSection';
import ExtracaoIA from '../../components/obras/ExtracaoIA';
import CurrencyInput from '../../components/obras/CurrencyInput';

const TIPOS = ['MOBILIDADE', 'INFRAESTRUTURA', 'EDIFICACAO', 'PAVIMENTACAO', 'SANEAMENTO'];
const STATUS_OBRA = ['EM_ANDAMENTO', 'PARALISADA', 'CONCLUIDA'];

const TIPOS_LICITACAO = [
  { v: 'CONCORRENCIA',        l: 'Concorrência' },
  { v: 'TOMADA_PRECOS',       l: 'Tomada de Preços' },
  { v: 'CONVITE',             l: 'Convite' },
  { v: 'PREGAO_ELETRONICO',   l: 'Pregão Eletrônico' },
  { v: 'PREGAO_PRESENCIAL',   l: 'Pregão Presencial' },
  { v: 'DISPENSA',            l: 'Dispensa' },
  { v: 'INEXIGIBILIDADE',     l: 'Inexigibilidade' },
  { v: 'RDC',                 l: 'RDC' },
  { v: 'CREDENCIAMENTO',      l: 'Credenciamento' },
];
const CATEGORIAS_CONTRATO = [
  { v: 'OBRA',                l: 'Obra' },
  { v: 'SERVICO_ENGENHARIA',  l: 'Serviço de Engenharia' },
  { v: 'SERVICO_COMUM',       l: 'Serviço Comum' },
  { v: 'FORNECIMENTO',        l: 'Fornecimento' },
  { v: 'LOCACAO',             l: 'Locação' },
  { v: 'OUTROS',              l: 'Outros' },
];
const STATUS_CONTRATO = ['PROPOSTA', 'ASSINADO', 'EM_EXECUCAO', 'SUSPENSO', 'RESCINDIDO', 'CONCLUIDO'];

type FormState = {
  // identificação básica
  titulo: string; tipo: string; status: string;
  observacoes: string;
  dataInicio: string; previsaoFim: string; dataConclusao: string;
  // localização
  endereco: string; bairro: string; latitude: string; longitude: string;
  // licitação
  processoSei: string; tipoLicitacao: string; dataBaseLicitacao: string;
  dataHomologacao: string; modalidadeObservacoes: string;
  primeiraColocada: string;  valorPrimeiraColocada: string;
  segundaColocada: string;   valorSegundaColocada: string;
  terceiraColocada: string;  valorTerceiraColocada: string;
  // contrato
  numeroContrato: string; categoriaContrato: string; objetoContrato: string;
  dataAssinatura: string; vigenciaContrato: string; statusContrato: string;
  fiscalContrato: string; gestorContrato: string;
  licencaAmbiental: boolean; numeroLicencaAmbiental: string; validadeLicencaAmb: string; orgaoLicenciadorAmb: string;
  // financeiro
  valorContratado: string; valorAditivo: string; valorSupressao: string; valorEmpenhado: string;
  fonteRecursosCodigo: string; fonteRecursosDescricao: string;
  valorContrapartida: string; fonteContrapartida: string;
  // legacy
  valor: string; percentualExecutado: string;
};

const empty: FormState = {
  titulo: '', tipo: 'MOBILIDADE', status: 'EM_ANDAMENTO', observacoes: '',
  dataInicio: '', previsaoFim: '', dataConclusao: '',
  endereco: '', bairro: '', latitude: '', longitude: '',
  processoSei: '', tipoLicitacao: '', dataBaseLicitacao: '', dataHomologacao: '', modalidadeObservacoes: '',
  primeiraColocada: '', valorPrimeiraColocada: '',
  segundaColocada: '',  valorSegundaColocada: '',
  terceiraColocada: '', valorTerceiraColocada: '',
  numeroContrato: '', categoriaContrato: '', objetoContrato: '',
  dataAssinatura: '', vigenciaContrato: '', statusContrato: 'PROPOSTA',
  fiscalContrato: '', gestorContrato: '',
  licencaAmbiental: false, numeroLicencaAmbiental: '', validadeLicencaAmb: '', orgaoLicenciadorAmb: '',
  valorContratado: '', valorAditivo: '0', valorSupressao: '0', valorEmpenhado: '0',
  fonteRecursosCodigo: '', fonteRecursosDescricao: '',
  valorContrapartida: '0', fonteContrapartida: '',
  valor: '', percentualExecutado: '0',
};

function n(v: string) { const x = parseFloat(v); return isNaN(x) ? 0 : x; }
function fmtMoeda(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// ── Card wrapper ──────────────────────────────────────────────────────────────
function Card({ title, icon, color, children }: { title: string; icon: React.ReactNode; color: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold mb-5" style={{ color }}>
        {icon} {title}
      </h2>
      {children}
    </div>
  );
}

export default function ObraForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const editing = Boolean(id);

  const [form, setForm] = useState<FormState>(empty);
  const [totalMedido, setTotalMedido] = useState(0);
  const [statusOriginal, setStatusOriginal] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [criandoRascunho, setCriandoRascunho] = useState(false);

  // Trava a obra quando ela já foi concluída em uma sessão anterior
  const lockedConcluida = statusOriginal === 'CONCLUIDA';
  const readOnlyAll = lockedConcluida && !isAdmin;
  const onlyStatusEditavel = lockedConcluida && isAdmin;
  const camposDesabilitados = readOnlyAll || onlyStatusEditavel;

  // Carrega aditivos para calcular Previsão de Fim
  const { data: aditivosList = [] } = useQuery({
    queryKey: ['aditivos', id],
    queryFn: async () => (await api.get(`/obras/${id}/aditivos`)).data as Array<{ prazoDias: number | null }>,
    enabled: Boolean(id) && editing,
  });

  // Auto-cria rascunho ao abrir "Nova Obra" para que anexos fiquem disponíveis imediatamente
  useEffect(() => {
    if (editing) return;
    let cancelled = false;
    setCriandoRascunho(true);
    api.post('/obras', { titulo: 'Nova Obra (rascunho)', tipo: 'MOBILIDADE', status: 'EM_ANDAMENTO' })
      .then(res => {
        if (!cancelled) navigate(`/obras/${res.data.id}/editar`, { replace: true });
      })
      .catch(() => {
        if (!cancelled) { setCriandoRascunho(false); toast.error('Erro ao iniciar cadastro.'); }
      });
    return () => { cancelled = true; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!editing) return;
    setCriandoRascunho(false);
    api.get(`/obras/${id}`).then(res => {
      const o = res.data;
      const toStr = (v: unknown) => v == null ? '' : String(v);
      const toDate = (v: unknown) => v ? String(v).substring(0, 10) : '';
      setForm({
        titulo: toStr(o.titulo),
        tipo: toStr(o.tipo) || 'MOBILIDADE', status: toStr(o.status) || 'EM_ANDAMENTO',
        observacoes: toStr(o.observacoes),
        dataInicio: toDate(o.dataInicio), previsaoFim: toDate(o.previsaoFim), dataConclusao: toDate(o.dataConclusao),
        endereco: toStr(o.endereco), bairro: toStr(o.bairro),
        latitude: toStr(o.latitude), longitude: toStr(o.longitude),
        processoSei: toStr(o.processoSei), tipoLicitacao: toStr(o.tipoLicitacao),
        dataBaseLicitacao: toDate(o.dataBaseLicitacao), dataHomologacao: toDate(o.dataHomologacao),
        modalidadeObservacoes: toStr(o.modalidadeObservacoes),
        primeiraColocada: toStr(o.primeiraColocada), valorPrimeiraColocada: toStr(o.valorPrimeiraColocada),
        segundaColocada: toStr(o.segundaColocada),   valorSegundaColocada: toStr(o.valorSegundaColocada),
        terceiraColocada: toStr(o.terceiraColocada), valorTerceiraColocada: toStr(o.valorTerceiraColocada),
        numeroContrato: toStr(o.numeroContrato), categoriaContrato: toStr(o.categoriaContrato),
        objetoContrato: toStr(o.objetoContrato),
        dataAssinatura: toDate(o.dataAssinatura), vigenciaContrato: toDate(o.vigenciaContrato),
        statusContrato: toStr(o.statusContrato) || 'PROPOSTA',
        fiscalContrato: toStr(o.fiscalContrato), gestorContrato: toStr(o.gestorContrato),
        licencaAmbiental: Boolean(o.licencaAmbiental),
        numeroLicencaAmbiental: toStr(o.numeroLicencaAmbiental),
        validadeLicencaAmb: toDate(o.validadeLicencaAmb),
        orgaoLicenciadorAmb: toStr(o.orgaoLicenciadorAmb),
        valorContratado: toStr(o.valorContratado),
        valorAditivo: toStr(o.valorAditivo) || '0',
        valorSupressao: toStr(o.valorSupressao) || '0',
        valorEmpenhado: toStr(o.valorEmpenhado) || '0',
        fonteRecursosCodigo: toStr(o.fonteRecursosCodigo),
        fonteRecursosDescricao: toStr(o.fonteRecursosDescricao),
        valorContrapartida: toStr(o.valorContrapartida) || '0',
        fonteContrapartida: toStr(o.fonteContrapartida),
        valor: toStr(o.valor),
        percentualExecutado: toStr(o.percentualExecutado) || '0',
      });
      setTotalMedido(Number(o._calculados?.totalMedido ?? 0));
      setStatusOriginal(String(o.status ?? ''));
    });
  }, [id, editing]);

  function set<K extends keyof FormState>(k: K, v: FormState[K]) {
    setForm(prev => ({ ...prev, [k]: v }));
  }

  async function uploadAnexos(arquivos: File[], categoria: string, aditivoId?: string) {
    if (!id || arquivos.length === 0) return;
    for (const f of arquivos) {
      const fd = new FormData();
      fd.append('arquivo', f);
      fd.append('obraId', id);
      fd.append('categoria', categoria);
      if (aditivoId) fd.append('aditivoId', aditivoId);
      try {
        await api.post('/anexos', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      } catch {
        toast.error(`Falha ao anexar ${f.name}.`);
      }
    }
    qc.invalidateQueries({ queryKey: ['anexos', id, categoria] });
    if (aditivoId) qc.invalidateQueries({ queryKey: ['anexos', id, 'ADITIVO', aditivoId, null] });
  }

  // Merge dos dados extraídos pela IA — converte tudo para string (compatível com o estado do form).
  // Pula null/undefined/"" para não sobrescrever campos já preenchidos com "nada".
  async function aplicarDadosIA(dados: Record<string, unknown>, _avisos: string[], arquivos: File[] = []) {
    const tipoDoc = dados.tipoDocumento;
    const aditivoTipo = dados.aditivoTipo as string | undefined;

    // Caso seja um ADITIVO, cria o registro e anexa os arquivos a ele
    if (tipoDoc === 'ADITIVO' && aditivoTipo && id) {
      const dias = typeof dados.aditivoPrazoDias === 'number' ? dados.aditivoPrazoDias : null;
      const valor = typeof dados.aditivoValor === 'number' ? dados.aditivoValor : null;
      try {
        const novoAditivo = await api.post(`/obras/${id}/aditivos`, {
          tipo: aditivoTipo,
          numero: dados.aditivoNumero || null,
          data: dados.aditivoData || new Date().toISOString().slice(0, 10),
          valor,
          prazoDias: dias,
          justificativa: dados.aditivoJustificativa || null,
        });
        await uploadAnexos(arquivos, 'ADITIVO', novoAditivo.data?.id);
        qc.invalidateQueries({ queryKey: ['aditivos', id] });
        if (dias && (aditivoTipo === 'ADITIVO_PRAZO' || aditivoTipo === 'ADITIVO_MISTO')) {
          toast.success(`Aditivo criado. Previsão de fim ajustada em ${dias > 0 ? '+' : ''}${dias} dias.`);
        } else {
          toast.success('Aditivo criado.');
        }
      } catch {
        toast.error('Erro ao registrar aditivo automaticamente.');
      }
      return;
    }

    // Caso padrão (OBRA): preenche campos da obra e anexa arquivos como CONTRATO
    setForm(prev => {
      const novo = { ...prev };
      for (const [k, v] of Object.entries(dados)) {
        if (v === null || v === undefined || v === '') continue;
        if (k.startsWith('aditivo') || k === 'tipoDocumento') continue;
        if (!(k in novo)) continue;
        const key = k as keyof FormState;
        if (typeof v === 'boolean') {
          (novo as Record<string, unknown>)[key] = v;
        } else {
          (novo as Record<string, unknown>)[key] = String(v);
        }
      }
      return novo;
    });
    await uploadAnexos(arquivos, 'CONTRATO');
  }

  // Cálculos derivados
  const valorAtualizado = n(form.valorContratado) + n(form.valorAditivo) - n(form.valorSupressao);
  const percentExecucao = valorAtualizado > 0 ? (totalMedido / valorAtualizado) * 100 : 0;

  // Soma dos dias dos aditivos (positivos ou negativos)
  const somaAditivosDias = useMemo(
    () => aditivosList.reduce((acc, a) => acc + (Number(a.prazoDias) || 0), 0),
    [aditivosList]
  );

  // Previsão de fim = vigência + soma dos dias dos aditivos
  const previsaoFimCalc = useMemo(() => {
    if (!form.vigenciaContrato) return '';
    const d = new Date(form.vigenciaContrato);
    if (somaAditivosDias) d.setDate(d.getDate() + somaAditivosDias);
    return d.toISOString().slice(0, 10);
  }, [form.vigenciaContrato, somaAditivosDias]);

  // Prazo em dias = vigencia - dataAssinatura (derivado)
  const prazoDias = useMemo(() => {
    if (!form.dataAssinatura || !form.vigenciaContrato) return '';
    const d1 = new Date(form.dataAssinatura).getTime();
    const d2 = new Date(form.vigenciaContrato).getTime();
    const diff = Math.round((d2 - d1) / 86400000);
    return diff > 0 ? String(diff) : '';
  }, [form.dataAssinatura, form.vigenciaContrato]);

  function onPrazoDiasChange(v: string) {
    const dias = parseInt(v, 10);
    if (!form.dataAssinatura) { setError('Informe a Data de Assinatura antes de definir o prazo.'); return; }
    if (isNaN(dias) || dias <= 0) { set('vigenciaContrato', ''); return; }
    const d = new Date(form.dataAssinatura);
    d.setDate(d.getDate() + dias);
    set('vigenciaContrato', d.toISOString().slice(0, 10));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.titulo.trim()) { setError('Título é obrigatório.'); return; }
    if (form.dataInicio && form.previsaoFim && form.previsaoFim < form.dataInicio) {
      setError('Previsão de fim não pode ser anterior à data de início.'); return;
    }

    setLoading(true);
    try {
      // Se estava CONCLUIDA e ADMIN reabriu, envia só o status (backend também filtra)
      if (lockedConcluida && isAdmin) {
        await api.put(`/obras/${id}`, { status: form.status });
        toast.success(form.status === 'CONCLUIDA' ? 'Obra mantida concluída.' : 'Obra reaberta para edição.');
        setStatusOriginal(form.status);
        setLoading(false);
        return;
      }

      const payload: Record<string, unknown> = {
        ...form,
        // legacy: valor passa a refletir o contratado (compatibilidade com listas existentes)
        valor: form.valorContratado || form.valor || null,
        percentualExecutado: percentExecucao || n(form.percentualExecutado) || 0,
        // numéricos
        latitude: form.latitude ? Number(form.latitude) : null,
        longitude: form.longitude ? Number(form.longitude) : null,
        valorPrimeiraColocada: form.valorPrimeiraColocada ? Number(form.valorPrimeiraColocada) : null,
        valorSegundaColocada: form.valorSegundaColocada ? Number(form.valorSegundaColocada) : null,
        valorTerceiraColocada: form.valorTerceiraColocada ? Number(form.valorTerceiraColocada) : null,
        valorContratado: form.valorContratado ? Number(form.valorContratado) : null,
        valorAditivo: Number(form.valorAditivo) || 0,
        valorSupressao: Number(form.valorSupressao) || 0,
        valorEmpenhado: Number(form.valorEmpenhado) || 0,
        valorContrapartida: Number(form.valorContrapartida) || 0,
        // enums vazios viram null
        tipoLicitacao: form.tipoLicitacao || null,
        categoriaContrato: form.categoriaContrato || null,
      };

      await api.put(`/obras/${id}`, payload);
      toast.success('Obra salva.');
      navigate(`/obras/${id}`);
    } catch {
      setError('Erro ao salvar obra. Verifique os dados.');
      toast.error('Erro ao salvar obra.');
    } finally {
      setLoading(false);
    }
  }

  const NAVY = '#0F2B46';
  const TEAL = '#0D8A72';
  const ORANGE = '#F28C28';

  if (criandoRascunho) {
    return (
      <div className="flex items-center justify-center py-24 text-gray-500 gap-3">
        <Loader2 className="animate-spin" size={24} /> Preparando cadastro…
      </div>
    );
  }

  return (
    <div className="space-y-4" style={{ background: 'linear-gradient(180deg, #F0FBF7 0%, #F0F4F7 200px)' }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate('/obras')} className="p-2 hover:bg-white/60 rounded-lg">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-2xl font-bold" style={{ color: NAVY }}>{form.titulo === 'Nova Obra (rascunho)' ? 'Nova Obra' : 'Editar Obra'}</h1>
            <p className="text-sm text-gray-500">Cadastro de obra com dados contratuais e financeiros</p>
          </div>
        </div>
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}

      {lockedConcluida && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3">
          <Lock size={20} className="text-amber-700 mt-0.5 shrink-0" />
          <div className="text-sm text-amber-900">
            <p className="font-semibold">Obra concluída — edição bloqueada</p>
            {isAdmin
              ? <p>Para reabrir, altere o <strong>Status da Obra</strong> abaixo e salve. Apenas administradores podem fazer isso.</p>
              : <p>Apenas administradores podem reabrir esta obra.</p>}
          </div>
        </div>
      )}

      {!lockedConcluida && <ExtracaoIA onExtraido={(dados, avisos, arquivos) => aplicarDadosIA(dados, avisos, arquivos)} />}

      <form onSubmit={submit} className="space-y-4">
        <div className={`space-y-4 ${camposDesabilitados ? 'pointer-events-none opacity-60 select-none' : ''}`}>
        {/* ── Identificação e Contrato ─────────────────────────────────── */}
        <Card title="Identificação e Contrato" icon={<Building2 size={20} />} color={NAVY}>
          {/* Bloco: dados gerais da obra */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-3">
              <label className="block text-sm font-medium text-gray-700 mb-1">Título da Obra *</label>
              <input type="text" required value={form.titulo} onChange={e => set('titulo', e.target.value)}
                placeholder="Nome da obra"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tipo *</label>
              <select value={form.tipo} onChange={e => set('tipo', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className={onlyStatusEditavel ? 'pointer-events-auto opacity-100' : ''}>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status da Obra * {onlyStatusEditavel && <span className="text-amber-700 text-[11px] font-normal">(reabra alterando aqui)</span>}
              </label>
              <select value={form.status} onChange={e => set('status', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg text-sm ${onlyStatusEditavel ? 'border-amber-400 bg-amber-50' : 'border-gray-300'}`}>
                {STATUS_OBRA.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status do Contrato</label>
              <select value={form.statusContrato} onChange={e => set('statusContrato', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                {STATUS_CONTRATO.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="block text-sm font-medium text-gray-700 mb-1">Objeto do Contrato</label>
              <textarea rows={2} value={form.objetoContrato} onChange={e => set('objetoContrato', e.target.value)}
                placeholder="Cláusula 'DO OBJETO' do contrato..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
          </div>

          {/* Sub-divisor: Dados do Contrato */}
          <div className="mt-6 mb-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-gray-200" />
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">Dados do Contrato</span>
            <div className="h-px flex-1 bg-gray-200" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nº do Contrato</label>
              <input type="text" value={form.numeroContrato} onChange={e => set('numeroContrato', e.target.value)}
                placeholder="Ex: 001/2024"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Categoria</label>
              <select value={form.categoriaContrato} onChange={e => set('categoriaContrato', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option value="">Selecione</option>
                {CATEGORIAS_CONTRATO.map(c => <option key={c.v} value={c.v}>{c.l}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Data de Assinatura</label>
              <input type="date" value={form.dataAssinatura} onChange={e => set('dataAssinatura', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Prazo (dias)</label>
              <input type="number" min={1} value={prazoDias}
                onChange={e => onPrazoDiasChange(e.target.value)}
                placeholder="Ex: 180"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
              <p className="text-[11px] text-gray-400 mt-1">Calcula a vigência a partir da data de assinatura.</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Vigência</label>
              <input type="date" value={form.vigenciaContrato} onChange={e => set('vigenciaContrato', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Início da Execução</label>
              <input type="date" value={form.dataInicio} onChange={e => set('dataInicio', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Previsão de Fim</label>
              <input type="date" value={previsaoFimCalc} readOnly tabIndex={-1}
                className="w-full px-3 py-2 border border-gray-200 bg-gray-50 text-gray-700 rounded-lg text-sm cursor-not-allowed" />
              <p className="text-[11px] text-gray-400 mt-1">
                {somaAditivosDias ? `Vigência ${somaAditivosDias > 0 ? '+' : ''}${somaAditivosDias} dias (aditivos)` : 'Igual à vigência (sem aditivos)'}
              </p>
            </div>
            {form.status === 'CONCLUIDA' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Conclusão Real</label>
                <input type="date" value={form.dataConclusao} readOnly tabIndex={-1}
                  className="w-full px-3 py-2 border border-gray-200 bg-gray-50 text-gray-700 rounded-lg text-sm cursor-not-allowed" />
                <p className="text-[11px] text-gray-400 mt-1">Preenchido automaticamente ao concluir.</p>
              </div>
            )}
            <div className="md:col-span-1" />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fiscal do Contrato</label>
              <input type="text" value={form.fiscalContrato} onChange={e => set('fiscalContrato', e.target.value)}
                placeholder="Nome do fiscal"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Gestor do Contrato</label>
              <input type="text" value={form.gestorContrato} onChange={e => set('gestorContrato', e.target.value)}
                placeholder="Nome do gestor"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
          </div>

          {/* Licença ambiental */}
          <div className="mt-5 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <label className="flex items-center gap-2 text-sm font-medium text-amber-900 cursor-pointer">
              <input type="checkbox" checked={form.licencaAmbiental}
                onChange={e => set('licencaAmbiental', e.target.checked)}
                className="w-4 h-4" />
              <Leaf size={16} /> Esta obra possui licença ambiental?
            </label>
            {form.licencaAmbiental && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
                <input type="text" value={form.numeroLicencaAmbiental}
                  onChange={e => set('numeroLicencaAmbiental', e.target.value)}
                  placeholder="Nº da licença"
                  className="px-3 py-2 border border-amber-300 bg-white rounded-lg text-sm" />
                <input type="date" value={form.validadeLicencaAmb}
                  onChange={e => set('validadeLicencaAmb', e.target.value)}
                  className="px-3 py-2 border border-amber-300 bg-white rounded-lg text-sm" />
                <input type="text" value={form.orgaoLicenciadorAmb}
                  onChange={e => set('orgaoLicenciadorAmb', e.target.value)}
                  placeholder="Órgão licenciador (Ex: SEMAM)"
                  className="px-3 py-2 border border-amber-300 bg-white rounded-lg text-sm" />
              </div>
            )}
          </div>

          {id && (
            <>
              <div className="mt-5">
                <AditivosSection obraId={id} />
              </div>
              <div className="mt-5">
                <h3 className="text-sm font-semibold text-gray-700 mb-2">Anexos do Contrato</h3>
                <p className="text-xs text-gray-500 mb-2">Contrato assinado, ordens de serviço, termos, ARTs, publicações…</p>
                <AnexosSection obraId={id} categoria="CONTRATO" />
              </div>
            </>
          )}
        </Card>

        {/* ── Localização ───────────────────────────────────────────────── */}
        <Card title="Localização" icon={<MapPin size={20} />} color={TEAL}>
          <LocationPicker
            latitude={form.latitude} longitude={form.longitude}
            onChange={(la, ln) => { set('latitude', la); set('longitude', ln); }}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Endereço</label>
              <input type="text" value={form.endereco} onChange={e => set('endereco', e.target.value)}
                placeholder="Rua, número..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Bairro</label>
              <input type="text" value={form.bairro} onChange={e => set('bairro', e.target.value)}
                placeholder="Nome do bairro"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
          </div>
        </Card>

        {/* ── Processo Licitatório ──────────────────────────────────────── */}
        <Card title="Processo Licitatório" icon={<FileText size={20} />} color="#1E40AF">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nº Processo SEI</label>
              <input type="text" value={form.processoSei} onChange={e => set('processoSei', e.target.value)}
                placeholder="00001.000000/2024-00"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Licitação</label>
              <select value={form.tipoLicitacao} onChange={e => set('tipoLicitacao', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option value="">Selecione</option>
                {TIPOS_LICITACAO.map(t => <option key={t.v} value={t.v}>{t.l}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Data Base</label>
              <input type="date" value={form.dataBaseLicitacao} onChange={e => set('dataBaseLicitacao', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Data de Homologação</label>
              <input type="date" value={form.dataHomologacao} onChange={e => set('dataHomologacao', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Observações da Modalidade</label>
              <input type="text" value={form.modalidadeObservacoes} onChange={e => set('modalidadeObservacoes', e.target.value)}
                placeholder="Edital, lote, observações..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
          </div>

          <div className="mt-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-2">Três Primeiras Colocadas</h3>
            <div className="space-y-2">
              {([
                ['1ª', 'primeiraColocada', 'valorPrimeiraColocada'],
                ['2ª', 'segundaColocada',  'valorSegundaColocada'],
                ['3ª', 'terceiraColocada', 'valorTerceiraColocada'],
              ] as const).map(([lbl, kn, kv]) => (
                <div key={lbl} className="grid grid-cols-12 gap-2">
                  <input type="text" value={form[kn]} onChange={e => set(kn, e.target.value)}
                    placeholder={`${lbl} colocada — empresa / CNPJ`}
                    className="col-span-12 md:col-span-8 px-3 py-2 border border-gray-300 rounded-lg text-sm" />
                  <CurrencyInput value={form[kv]} onChange={v => set(kv, v)}
                    placeholder="Valor proposto"
                    className="col-span-12 md:col-span-4 px-3 py-2 border border-gray-300 rounded-lg text-sm" />
                </div>
              ))}
            </div>
          </div>

          {id && (
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-gray-700 mb-2">Anexos do Processo Licitatório</h3>
              <p className="text-xs text-gray-500 mb-2">Edital, ata de abertura, propostas, atas de julgamento, publicações DOM/DOU…</p>
              <AnexosSection obraId={id} categoria="LICITACAO" />
            </div>
          )}
        </Card>

        {/* ── Dados Financeiros ─────────────────────────────────────────── */}
        <Card title="Dados Financeiros" icon={<DollarSign size={20} />} color="#16A34A">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Valor Contratado *</label>
              <CurrencyInput value={form.valorContratado}
                onChange={v => set('valorContratado', v)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Valor Aditivo</label>
              <CurrencyInput value={form.valorAditivo}
                onChange={v => set('valorAditivo', v)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Valor Supressão</label>
              <CurrencyInput value={form.valorSupressao}
                onChange={v => set('valorSupressao', v)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Valor Atualizado (R$)</label>
              <div className="px-3 py-2 bg-gray-100 rounded-lg text-sm font-semibold" style={{ color: TEAL }}>
                {fmtMoeda(valorAtualizado)}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Valor Empenhado</label>
              <CurrencyInput value={form.valorEmpenhado}
                onChange={v => set('valorEmpenhado', v)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Total Medido (R$)</label>
              <div className="px-3 py-2 bg-gray-100 rounded-lg text-sm font-semibold text-gray-700">
                {fmtMoeda(totalMedido)}
              </div>
            </div>
          </div>

          {/* Bloco % execução calculado */}
          <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
            <div className="text-xs text-emerald-700 mb-1">% de Execução (calculado)</div>
            <div className="text-3xl font-bold" style={{ color: TEAL }}>{percentExecucao.toFixed(2)}%</div>
            <div className="text-xs text-emerald-700 mt-1">Total Medido / Valor Atualizado × 100</div>
          </div>

          {/* Fonte de recursos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fonte de Recursos — Código</label>
              <input type="text" value={form.fonteRecursosCodigo}
                onChange={e => set('fonteRecursosCodigo', e.target.value)}
                placeholder="Ex: 100"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fonte de Recursos — Descrição</label>
              <input type="text" value={form.fonteRecursosDescricao}
                onChange={e => set('fonteRecursosDescricao', e.target.value)}
                placeholder="Ex: Recursos Próprios"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Contrapartida</label>
              <CurrencyInput value={form.valorContrapartida}
                onChange={v => set('valorContrapartida', v)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Contrapartida — Fonte</label>
              <input type="text" value={form.fonteContrapartida}
                onChange={e => set('fonteContrapartida', e.target.value)}
                placeholder="Origem da contrapartida"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
          </div>
        </Card>

        {/* ── Observações ───────────────────────────────────────────────── */}
        <Card title="Observações Gerais" icon={<FileText size={20} />} color={ORANGE}>
          <textarea rows={3} value={form.observacoes} onChange={e => set('observacoes', e.target.value)}
            placeholder="Anotações adicionais..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </Card>
        </div>

        {/* ── Botões ────────────────────────────────────────────────────── */}
        <div className="flex justify-end gap-3 pb-8">
          <button type="button" onClick={() => navigate('/obras')}
            className="px-4 py-2 border border-gray-300 bg-white rounded-lg text-sm hover:bg-gray-50">
            Cancelar
          </button>
          {!readOnlyAll && (
            <button type="submit" disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-2 text-white rounded-lg text-sm disabled:opacity-60"
              style={{ background: TEAL }}>
              <Save size={16} /> {loading ? 'Salvando...' : (onlyStatusEditavel ? 'Salvar status' : 'Salvar Obra')}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
