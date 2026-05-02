import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Save } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import AnexosSection from './AnexosSection';
import CurrencyInput from './CurrencyInput';

const TIPOS = [
  { v: 'ADITIVO_PRAZO',   l: 'Aditivo de Prazo' },
  { v: 'ADITIVO_VALOR',   l: 'Aditivo de Valor' },
  { v: 'ADITIVO_MISTO',   l: 'Aditivo Misto (prazo + valor)' },
  { v: 'REAJUSTE',        l: 'Reajuste' },
  { v: 'REEQUILIBRIO',    l: 'Reequilíbrio' },
  { v: 'APOSTILAMENTO',   l: 'Apostilamento' },
];

type Aditivo = {
  id: string;
  tipo: string;
  numero: string | null;
  data: string;
  valor: number | string | null;
  prazoDias: number | null;
  justificativa: string | null;
  processoSei: string | null;
};

function fmtMoeda(v: number | string | null) {
  if (v == null) return '—';
  const n = typeof v === 'string' ? parseFloat(v) : v;
  if (isNaN(n)) return '—';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function AditivosSection({ obraId }: { obraId: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [novo, setNovo] = useState({
    tipo: 'ADITIVO_PRAZO', numero: '',
    data: new Date().toISOString().substring(0, 10),
    valor: '', prazoDias: '', justificativa: '', processoSei: '',
  });
  const [adicionando, setAdicionando] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data: lista = [] } = useQuery({
    queryKey: ['aditivos', obraId],
    queryFn: async () => (await api.get(`/obras/${obraId}/aditivos`)).data as Aditivo[],
  });

  const create = useMutation({
    mutationFn: () => api.post(`/obras/${obraId}/aditivos`, novo),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['aditivos', obraId] });
      toast.success('Aditivo registrado.');
      setNovo({ tipo: 'ADITIVO_PRAZO', numero: '', data: new Date().toISOString().substring(0, 10), valor: '', prazoDias: '', justificativa: '', processoSei: '' });
      setAdicionando(false);
    },
    onError: () => toast.error('Erro ao registrar aditivo.'),
  });

  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/obras/${obraId}/aditivos/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['aditivos', obraId] }); toast.success('Aditivo excluído.'); },
    onError: () => toast.error('Erro ao excluir aditivo.'),
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-gray-700">Aditivos, Reajustes e Reequilíbrios</h4>
        {!adicionando && (
          <button type="button" onClick={() => setAdicionando(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-white rounded-lg" style={{ background: '#0D8A72' }}>
            <Plus size={14} /> Adicionar
          </button>
        )}
      </div>

      {adicionando && (
        <div className="border border-gray-200 rounded-lg p-4 bg-gray-50 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-gray-600 mb-1">Tipo *</label>
              <select value={novo.tipo} onChange={e => setNovo(p => ({ ...p, tipo: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                {TIPOS.map(t => <option key={t.v} value={t.v}>{t.l}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Nº</label>
              <input type="text" value={novo.numero} onChange={e => setNovo(p => ({ ...p, numero: e.target.value }))}
                placeholder="Ex: 1º TA"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Data *</label>
              <input type="date" value={novo.data} onChange={e => setNovo(p => ({ ...p, data: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-gray-600 mb-1">Valor</label>
              <CurrencyInput value={novo.valor} onChange={v => setNovo(p => ({ ...p, valor: v }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Prazo (dias)</label>
              <input type="number" value={novo.prazoDias} onChange={e => setNovo(p => ({ ...p, prazoDias: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Processo SEI</label>
              <input type="text" value={novo.processoSei} onChange={e => setNovo(p => ({ ...p, processoSei: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">Justificativa</label>
            <textarea rows={2} value={novo.justificativa} onChange={e => setNovo(p => ({ ...p, justificativa: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdicionando(false)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-100">Cancelar</button>
            <button type="button" onClick={() => create.mutate()}
              disabled={create.isPending}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-sm text-white rounded-lg" style={{ background: '#0D8A72' }}>
              <Save size={14} /> Salvar
            </button>
          </div>
        </div>
      )}

      {lista.length === 0 && !adicionando && (
        <p className="text-sm text-gray-400 italic">Nenhum aditivo, reajuste ou reequilíbrio registrado.</p>
      )}

      {lista.map(a => (
        <div key={a.id} className="border border-gray-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-white flex flex-wrap items-center gap-3">
            <span className="px-2 py-1 rounded text-xs font-medium bg-indigo-50 text-indigo-700">
              {TIPOS.find(t => t.v === a.tipo)?.l ?? a.tipo}
            </span>
            {a.numero && <span className="text-sm font-medium text-gray-800">{a.numero}</span>}
            <span className="text-sm text-gray-500">{new Date(a.data).toLocaleDateString('pt-BR')}</span>
            {a.valor != null && <span className="text-sm text-gray-700">{fmtMoeda(a.valor)}</span>}
            {a.prazoDias != null && <span className="text-sm text-gray-700">+{a.prazoDias} dias</span>}
            <div className="ml-auto flex items-center gap-1">
              <button type="button" onClick={() => setExpanded(expanded === a.id ? null : a.id)}
                className="px-2 py-1 text-xs text-gray-500 hover:text-gray-800">
                {expanded === a.id ? 'Ocultar' : 'Detalhes/Anexos'}
              </button>
              <button type="button" onClick={async () => {
                const ok = await confirm({ title: 'Excluir aditivo', message: `Excluir este registro?`, confirmLabel: 'Excluir' });
                if (ok) del.mutate(a.id);
              }} className="p-1 text-gray-400 hover:text-red-600">
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          {expanded === a.id && (
            <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 space-y-3">
              {a.justificativa && (
                <div>
                  <div className="text-xs text-gray-500 mb-0.5">Justificativa</div>
                  <p className="text-sm text-gray-700">{a.justificativa}</p>
                </div>
              )}
              {a.processoSei && (
                <div className="text-xs text-gray-500">Processo SEI: <span className="text-gray-700">{a.processoSei}</span></div>
              )}
              <div>
                <div className="text-xs text-gray-500 mb-1">Anexos</div>
                <AnexosSection obraId={obraId} aditivoId={a.id} categoria="ADITIVO" compact />
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
