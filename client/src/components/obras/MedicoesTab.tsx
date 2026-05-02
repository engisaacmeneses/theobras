import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Plus, Save, Trash2, Pencil, X, Paperclip, ChevronDown, ChevronRight } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import AnexosSection from './AnexosSection';
import CurrencyInput from './CurrencyInput';

type Medicao = {
  id: string;
  mes: number; ano: number;
  valorProjetado: number | string | null;
  valorMedido: number | string | null;
  dataMedicao: string | null;
  numeroMedicao: string | null;
  observacoes: string | null;
};

type Resp = { medicoes: Medicao[]; totalProjetado: number; totalMedido: number };

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function fmtMoeda(v: number | string | null | undefined) {
  if (v == null) return '—';
  const n = typeof v === 'string' ? parseFloat(v) : v;
  if (isNaN(n)) return '—';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function num(v: number | string | null | undefined): number {
  if (v == null) return 0;
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return isNaN(n) ? 0 : n;
}

export default function MedicoesTab({ obraId }: { obraId: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const podeEditar = user && ['ADMIN', 'GESTOR', 'FISCAL'].includes(user.role);

  const [editandoId, setEditandoId] = useState<string | 'novo' | null>(null);
  const [form, setForm] = useState({
    mes: new Date().getMonth() + 1, ano: new Date().getFullYear(),
    valorProjetado: '', valorMedido: '', dataMedicao: '',
    numeroMedicao: '', observacoes: '',
  });
  const [anexosAbertos, setAnexosAbertos] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['medicoes', obraId],
    queryFn: async () => (await api.get(`/obras/${obraId}/medicoes`)).data as Resp,
  });

  const lista = data?.medicoes ?? [];

  function abrirNovo() {
    const hoje = new Date();
    setForm({
      mes: hoje.getMonth() + 1, ano: hoje.getFullYear(),
      valorProjetado: '', valorMedido: '',
      dataMedicao: hoje.toISOString().substring(0, 10),
      numeroMedicao: '', observacoes: '',
    });
    setEditandoId('novo');
  }

  function abrirEdicao(m: Medicao) {
    setForm({
      mes: m.mes, ano: m.ano,
      valorProjetado: m.valorProjetado != null ? String(m.valorProjetado) : '',
      valorMedido: m.valorMedido != null ? String(m.valorMedido) : '',
      dataMedicao: m.dataMedicao ? m.dataMedicao.substring(0, 10) : '',
      numeroMedicao: m.numeroMedicao ?? '',
      observacoes: m.observacoes ?? '',
    });
    setEditandoId(m.id);
  }

  const save = useMutation({
    mutationFn: async () => {
      if (editandoId === 'novo') {
        return api.post(`/obras/${obraId}/medicoes`, form);
      }
      return api.put(`/obras/${obraId}/medicoes/${editandoId}`, form);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['medicoes', obraId] });
      qc.invalidateQueries({ queryKey: ['obra', obraId] });
      toast.success('Medição salva.');
      setEditandoId(null);
    },
    onError: () => toast.error('Erro ao salvar medição.'),
  });

  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/obras/${obraId}/medicoes/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['medicoes', obraId] });
      qc.invalidateQueries({ queryKey: ['obra', obraId] });
      toast.success('Medição excluída.');
    },
    onError: () => toast.error('Erro ao excluir medição.'),
  });

  // ── Dados para o gráfico (acumulado projetado vs realizado por competência) ─
  const grafico = useMemo(() => {
    const ordered = [...lista].sort((a, b) => a.ano !== b.ano ? a.ano - b.ano : a.mes - b.mes);
    let accProj = 0, accReal = 0;
    return ordered.map(m => {
      const proj = num(m.valorProjetado);
      const real = num(m.valorMedido);
      accProj += proj; accReal += real;
      return {
        label: `${MESES[m.mes - 1]}/${String(m.ano).slice(2)}`,
        Projetado: proj,
        Realizado: real,
        AcumProjetado: accProj,
        AcumRealizado: accReal,
      };
    });
  }, [lista]);

  const totalProj = data?.totalProjetado ?? 0;
  const totalReal = data?.totalMedido ?? 0;
  const desvio = totalReal - totalProj;
  const perc = totalProj > 0 ? (totalReal / totalProj) * 100 : 0;

  return (
    <div className="space-y-4">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl shadow-sm p-4">
          <div className="text-xs text-gray-500">Total Projetado</div>
          <div className="text-xl font-bold mt-1" style={{ color: '#1E40AF' }}>{fmtMoeda(totalProj)}</div>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-4">
          <div className="text-xs text-gray-500">Total Realizado</div>
          <div className="text-xl font-bold mt-1" style={{ color: '#0D8A72' }}>{fmtMoeda(totalReal)}</div>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-4">
          <div className="text-xs text-gray-500">Desvio</div>
          <div className={`text-xl font-bold mt-1 ${desvio < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
            {desvio >= 0 ? '+' : ''}{fmtMoeda(desvio)}
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-4">
          <div className="text-xs text-gray-500">% Realizado / Projetado</div>
          <div className="text-xl font-bold mt-1" style={{ color: '#0F2B46' }}>{perc.toFixed(1)}%</div>
        </div>
      </div>

      {/* Gráfico */}
      <div className="bg-white rounded-xl shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-gray-800">Cronograma — Projetado vs Realizado</h3>
        </div>
        {grafico.length === 0 ? (
          <p className="text-sm text-gray-400 italic py-10 text-center">Cadastre medições para visualizar o gráfico.</p>
        ) : (
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={grafico} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => fmtMoeda(v)} />
              <Legend />
              <Bar dataKey="Projetado" fill="#93C5FD" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Realizado" fill="#0D8A72" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Tabela + edição */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
          <h3 className="font-semibold text-gray-800">Medições mês a mês</h3>
          {podeEditar && editandoId !== 'novo' && (
            <button onClick={abrirNovo}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-white rounded-lg" style={{ background: '#0D8A72' }}>
              <Plus size={14} /> Nova / Atualizar mês
            </button>
          )}
        </div>

        {/* Linha de edição */}
        {editandoId !== null && (
          <div className="px-5 py-4 bg-emerald-50/40 border-b border-emerald-200 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-1">
              <label className="block text-xs text-gray-600 mb-1">Mês</label>
              <select value={form.mes} onChange={e => setForm(p => ({ ...p, mes: Number(e.target.value) }))}
                disabled={editandoId !== 'novo'}
                className="w-full px-2 py-2 border border-gray-300 rounded-lg text-sm">
                {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
              </select>
            </div>
            <div className="md:col-span-1">
              <label className="block text-xs text-gray-600 mb-1">Ano</label>
              <input type="number" value={form.ano}
                disabled={editandoId !== 'novo'}
                onChange={e => setForm(p => ({ ...p, ano: Number(e.target.value) }))}
                className="w-full px-2 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-gray-600 mb-1">Projetado</label>
              <CurrencyInput value={form.valorProjetado}
                onChange={v => setForm(p => ({ ...p, valorProjetado: v }))}
                className="w-full px-2 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-gray-600 mb-1">Medido</label>
              <CurrencyInput value={form.valorMedido}
                onChange={v => setForm(p => ({ ...p, valorMedido: v }))}
                className="w-full px-2 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-gray-600 mb-1">Data</label>
              <input type="date" value={form.dataMedicao}
                onChange={e => setForm(p => ({ ...p, dataMedicao: e.target.value }))}
                className="w-full px-2 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-gray-600 mb-1">Nº Medição</label>
              <input type="text" value={form.numeroMedicao}
                onChange={e => setForm(p => ({ ...p, numeroMedicao: e.target.value }))}
                placeholder="Ex: 03/2024"
                className="w-full px-2 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div className="md:col-span-2 flex items-end gap-2">
              <button onClick={() => save.mutate()} disabled={save.isPending}
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-white rounded-lg text-sm" style={{ background: '#0D8A72' }}>
                <Save size={14} /> Salvar
              </button>
              <button onClick={() => setEditandoId(null)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">
                <X size={14} />
              </button>
            </div>
            <div className="md:col-span-12">
              <label className="block text-xs text-gray-600 mb-1">Observações</label>
              <input type="text" value={form.observacoes}
                onChange={e => setForm(p => ({ ...p, observacoes: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600 text-left text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Competência</th>
                <th className="px-4 py-3">Nº</th>
                <th className="px-4 py-3 text-right">Projetado</th>
                <th className="px-4 py-3 text-right">Medido</th>
                <th className="px-4 py-3 text-right">Desvio</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr><td colSpan={7} className="text-center py-8 text-gray-400">Carregando...</td></tr>
              ) : lista.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-8 text-gray-400">Nenhuma medição cadastrada.</td></tr>
              ) : lista.map(m => {
                const proj = num(m.valorProjetado), real = num(m.valorMedido);
                const dv = real - proj;
                const aberto = anexosAbertos === m.id;
                return (
                  <>
                    <tr key={m.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-800">{MESES[m.mes - 1]}/{m.ano}</td>
                      <td className="px-4 py-3 text-gray-600">{m.numeroMedicao ?? '—'}</td>
                      <td className="px-4 py-3 text-right text-gray-700">{fmtMoeda(m.valorProjetado)}</td>
                      <td className="px-4 py-3 text-right font-medium" style={{ color: '#0D8A72' }}>{fmtMoeda(m.valorMedido)}</td>
                      <td className={`px-4 py-3 text-right ${dv < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                        {proj > 0 || real > 0 ? `${dv >= 0 ? '+' : ''}${fmtMoeda(dv)}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{m.dataMedicao ? new Date(m.dataMedicao).toLocaleDateString('pt-BR') : '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => setAnexosAbertos(aberto ? null : m.id)}
                            className="p-1.5 text-gray-500 hover:text-teal-700 hover:bg-teal-50 rounded" title="Anexos">
                            {aberto ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            <Paperclip size={14} className="inline -ml-1" />
                          </button>
                          {podeEditar && (
                            <button onClick={() => abrirEdicao(m)}
                              className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded" title="Editar">
                              <Pencil size={14} />
                            </button>
                          )}
                          {podeEditar && (
                            <button onClick={async () => {
                              const ok = await confirm({ title: 'Excluir medição', message: `Excluir a medição de ${MESES[m.mes - 1]}/${m.ano}?`, confirmLabel: 'Excluir' });
                              if (ok) del.mutate(m.id);
                            }} className="p-1.5 text-gray-500 hover:text-red-700 hover:bg-red-50 rounded" title="Excluir">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {aberto && (
                      <tr className="bg-gray-50">
                        <td colSpan={7} className="px-6 py-4">
                          {m.observacoes && <p className="text-sm text-gray-700 mb-3"><span className="text-xs text-gray-500">Obs.:</span> {m.observacoes}</p>}
                          <AnexosSection obraId={obraId} medicaoId={m.id} categoria="MEDICAO" compact />
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
