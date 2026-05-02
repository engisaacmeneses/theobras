import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, FileSpreadsheet, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../contexts/ToastContext';

const TIPO_OBRA = { MOBILIDADE: 'Mobilidade', INFRAESTRUTURA: 'Infraestrutura', EDIFICACAO: 'Edificação', PAVIMENTACAO: 'Pavimentação', SANEAMENTO: 'Saneamento' };
const STATUS_OBRA = { PLANEJADA: 'Planejada', EM_LICITACAO: 'Em Licitação', EM_ANDAMENTO: 'Em Andamento', PARALISADA: 'Paralisada', CONCLUIDA: 'Concluída', CANCELADA: 'Cancelada' };
const TIPO_MAN = { CORRETIVA: 'Corretiva', PREVENTIVA: 'Preventiva', URGENTE: 'Urgente', EMERGENCIAL: 'Emergencial' };
const STATUS_MAN = { PENDENTE: 'Pendente', EM_ANDAMENTO: 'Em Andamento', CONCLUIDA: 'Concluída', CANCELADA: 'Cancelada' };
const PRIORIDADES = { BAIXA: 'Baixa', MEDIA: 'Média', ALTA: 'Alta', CRITICA: 'Crítica' };

async function baixar(url: string, filename: string, params: Record<string, string>) {
  const res = await api.get(url, { params, responseType: 'blob' });
  const blobUrl = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = blobUrl; a.download = filename; a.click();
  URL.revokeObjectURL(blobUrl);
}

function compactParams(obj: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v));
}

export default function Relatorios() {
  const toast = useToast();
  // ── Obras ──────────────────────────────────────────────────────────────────
  const [oTipo, setOTipo] = useState('');
  const [oStatus, setOStatus] = useState('');
  const [oInicio, setOInicio] = useState('');
  const [oFim, setOFim] = useState('');
  const [oVis, setOVis] = useState(false);
  const [loadingO, setLoadingO] = useState<'pdf' | 'xlsx' | null>(null);

  const { data: obrasPreview } = useQuery({
    queryKey: ['rel-obras', { oTipo, oStatus, oInicio, oFim, oVis }],
    queryFn: async () => {
      const params = compactParams({ tipo: oTipo, status: oStatus });
      return (await api.get('/obras', { params: { ...params, limit: '50' } })).data;
    },
    enabled: oVis,
  });

  async function exportar(tipo: 'pdf' | 'xlsx', recurso: 'obras' | 'manutencoes', params: Record<string, string>, setLoading: (v: 'pdf' | 'xlsx' | null) => void) {
    setLoading(tipo);
    try {
      await baixar(`/relatorios/${recurso}/${tipo}`, `relatorio-${recurso}.${tipo}`, params);
    } catch {
      toast.error('Erro ao gerar relatório.');
    } finally {
      setLoading(null);
    }
  }

  // ── Diário ─────────────────────────────────────────────────────────────────
  const { data: listaObras } = useQuery({
    queryKey: ['obras-select'],
    queryFn: async () => (await api.get('/obras', { params: { limit: '200' } })).data,
  });
  const [obraDiario, setObraDiario] = useState('');
  const [loadingD, setLoadingD] = useState(false);

  async function gerarDiario() {
    if (!obraDiario) return;
    setLoadingD(true);
    try {
      await baixar(`/relatorios/diario/${obraDiario}/pdf`, `diario-obra.pdf`, {});
    } catch {
      toast.error('Erro ao gerar PDF do diário.');
    } finally {
      setLoadingD(false);
    }
  }

  // ── Manutenções ───────────────────────────────────────────────────────────
  const [mTipo, setMTipo] = useState('');
  const [mPrio, setMPrio] = useState('');
  const [mStatus, setMStatus] = useState('');
  const [loadingM, setLoadingM] = useState<'pdf' | 'xlsx' | null>(null);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6" style={{ color: '#0F2B46' }}>Relatórios</h1>

      {/* ─── Relatório de Obras ─────────────────────────────────────────── */}
      <section className="bg-white rounded-xl shadow-sm p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#0F2B46' }}>Relatório de Obras</h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
          <select value={oTipo} onChange={e => setOTipo(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
            <option value="">Todos os tipos</option>
            {Object.entries(TIPO_OBRA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select value={oStatus} onChange={e => setOStatus(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
            <option value="">Todos os status</option>
            {Object.entries(STATUS_OBRA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input type="date" value={oInicio} onChange={e => setOInicio(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          <input type="date" value={oFim} onChange={e => setOFim(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => setOVis(v => !v)}
            className="px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 text-sm">
            {oVis ? 'Ocultar prévia' : 'Visualizar'}
          </button>
          <button
            onClick={() => exportar('pdf', 'obras', compactParams({ tipo: oTipo, status: oStatus, dataInicio: oInicio, dataFim: oFim }), setLoadingO)}
            disabled={loadingO !== null}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 text-sm disabled:opacity-60">
            {loadingO === 'pdf' ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            Exportar PDF
          </button>
          <button
            onClick={() => exportar('xlsx', 'obras', compactParams({ tipo: oTipo, status: oStatus, dataInicio: oInicio, dataFim: oFim }), setLoadingO)}
            disabled={loadingO !== null}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-100 text-sm disabled:opacity-60">
            {loadingO === 'xlsx' ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />}
            Exportar Excel
          </button>
        </div>

        {oVis && obrasPreview && (
          <div className="mt-5 overflow-x-auto border border-gray-200 rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
                <tr>
                  <th className="px-3 py-2 text-left">Título</th>
                  <th className="px-3 py-2 text-left">Tipo</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2 text-left">Progresso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {obrasPreview.obras.map((o: { id: string; titulo: string; tipo: string; status: string; percentualExecutado: number }) => (
                  <tr key={o.id}>
                    <td className="px-3 py-2">{o.titulo}</td>
                    <td className="px-3 py-2 text-gray-600">{TIPO_OBRA[o.tipo as keyof typeof TIPO_OBRA] ?? o.tipo}</td>
                    <td className="px-3 py-2 text-gray-600">{STATUS_OBRA[o.status as keyof typeof STATUS_OBRA] ?? o.status}</td>
                    <td className="px-3 py-2">{Math.round(o.percentualExecutado)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ─── Relatório do Diário ───────────────────────────────────────── */}
      <section className="bg-white rounded-xl shadow-sm p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#0F2B46' }}>Relatório de Diário de Obra</h2>
        <div className="flex flex-wrap items-center gap-3">
          <select value={obraDiario} onChange={e => setObraDiario(e.target.value)}
            className="flex-1 min-w-[200px] px-3 py-2 border border-gray-300 rounded-lg text-sm">
            <option value="">Selecione uma obra...</option>
            {listaObras?.obras?.map((o: { id: string; titulo: string }) => (
              <option key={o.id} value={o.id}>{o.titulo}</option>
            ))}
          </select>
          <button onClick={gerarDiario} disabled={!obraDiario || loadingD}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 text-sm disabled:opacity-60">
            {loadingD ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            Gerar PDF do Diário
          </button>
        </div>
      </section>

      {/* ─── Relatório de Manutenções ─────────────────────────────────── */}
      <section className="bg-white rounded-xl shadow-sm p-6">
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#0F2B46' }}>Relatório de Manutenções</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
          <select value={mTipo} onChange={e => setMTipo(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
            <option value="">Todos os tipos</option>
            {Object.entries(TIPO_MAN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select value={mPrio} onChange={e => setMPrio(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
            <option value="">Todas as prioridades</option>
            {Object.entries(PRIORIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select value={mStatus} onChange={e => setMStatus(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
            <option value="">Todos os status</option>
            {Object.entries(STATUS_MAN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportar('pdf', 'manutencoes', compactParams({ tipo: mTipo, prioridade: mPrio, status: mStatus }), setLoadingM)}
            disabled={loadingM !== null}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 text-sm disabled:opacity-60">
            {loadingM === 'pdf' ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            Exportar PDF
          </button>
          <button
            onClick={() => exportar('xlsx', 'manutencoes', compactParams({ tipo: mTipo, prioridade: mPrio, status: mStatus }), setLoadingM)}
            disabled={loadingM !== null}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-100 text-sm disabled:opacity-60">
            {loadingM === 'xlsx' ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />}
            Exportar Excel
          </button>
        </div>
      </section>
    </div>
  );
}
