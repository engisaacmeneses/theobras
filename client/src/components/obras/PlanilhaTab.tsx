import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sheet, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { useToast } from '../../contexts/ToastContext';
import { useQueryClient } from '@tanstack/react-query';
import ExtracaoPlanilhaIA from './ExtracaoPlanilhaIA';

type Item = {
  id: string;
  codigo: string;
  nivel: number;
  discriminacao: string;
  unidade: string | null;
  quantidade: number | string | null;
  precoUnitario: number | string | null;
  precoTotal: number | string;
  isGrupo: boolean;
  ordem: number;
};

function fmtBRL(v: unknown): string {
  if (v === null || v === undefined || v === '') return '-';
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  if (isNaN(n)) return '-';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtNum(v: unknown, decimals = 2): string {
  if (v === null || v === undefined || v === '') return '-';
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  if (isNaN(n)) return '-';
  return n.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export default function PlanilhaTab({ obraId }: { obraId: string }) {
  const { user } = useAuth();
  const podeEditar = user?.role === 'ADMIN' || user?.role === 'GESTOR' || user?.role === 'FISCAL';
  const confirm = useConfirm();
  const toast = useToast();
  const qc = useQueryClient();
  const [filtro, setFiltro] = useState('');

  const { data: itens = [], isLoading } = useQuery({
    queryKey: ['planilha', obraId],
    queryFn: async () => (await api.get(`/obras/${obraId}/planilha`)).data as Item[],
  });

  const itensFiltrados = useMemo(() => {
    if (!filtro.trim()) return itens;
    const q = filtro.toLowerCase();
    return itens.filter((it) =>
      it.codigo.toLowerCase().includes(q) ||
      it.discriminacao.toLowerCase().includes(q)
    );
  }, [itens, filtro]);

  const totalGeral = useMemo(() => {
    return itens
      .filter((it) => it.nivel === 1 && it.isGrupo)
      .reduce((acc, it) => acc + (parseFloat(String(it.precoTotal)) || 0), 0);
  }, [itens]);

  async function limpar() {
    const ok = await confirm({
      title: 'Limpar planilha',
      message: 'Isso vai remover todos os itens da planilha contratada. Continuar?',
      confirmLabel: 'Limpar',
    });
    if (!ok) return;
    try {
      await api.delete(`/obras/${obraId}/planilha`);
      toast.success('Planilha limpa.');
      qc.invalidateQueries({ queryKey: ['planilha', obraId] });
    } catch {
      toast.error('Erro ao limpar planilha.');
    }
  }

  return (
    <div className="space-y-4">
      {podeEditar && <ExtracaoPlanilhaIA obraId={obraId} />}

      <div className="bg-white rounded-xl shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Sheet size={20} className="text-teal-600" />
            <h3 className="font-bold text-gray-900">Orçamento Contratado</h3>
            <span className="text-sm text-gray-500">({itens.length} {itens.length === 1 ? 'item' : 'itens'})</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
                placeholder="Filtrar por código ou descrição..."
                className="pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm w-72"
              />
            </div>
            {podeEditar && itens.length > 0 && (
              <button
                onClick={limpar}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-lg"
                title="Limpar planilha"
              >
                <Trash2 size={14} /> Limpar
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-gray-500 text-sm">Carregando...</div>
        ) : itens.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">
            Nenhum item importado. Use o botão acima para analisar a planilha vencedora com IA.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-700">
                <tr>
                  <th className="px-3 py-2 text-left font-medium w-32">Item</th>
                  <th className="px-3 py-2 text-left font-medium">Discriminação</th>
                  <th className="px-3 py-2 text-center font-medium w-20">Unid.</th>
                  <th className="px-3 py-2 text-right font-medium w-28">Qtde.</th>
                  <th className="px-3 py-2 text-right font-medium w-32">Preço Unitário</th>
                  <th className="px-3 py-2 text-right font-medium w-36">Preço Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {itensFiltrados.map((it) => {
                  const indent = Math.max(0, (it.nivel - 1) * 12);
                  const grupoStyle = it.isGrupo
                    ? { backgroundColor: it.nivel === 1 ? '#0F2B46' : it.nivel === 2 ? '#1E3A5F' : '#E5E7EB' }
                    : {};
                  const grupoText = it.isGrupo && it.nivel <= 2 ? 'text-white font-bold' : it.isGrupo ? 'text-gray-900 font-semibold' : 'text-gray-700';
                  return (
                    <tr
                      key={it.id}
                      className={`hover:bg-gray-50 ${grupoText}`}
                      style={grupoStyle}
                    >
                      <td className="px-3 py-1.5 font-mono text-xs" style={{ paddingLeft: 12 + indent }}>
                        {it.codigo}
                      </td>
                      <td className="px-3 py-1.5">{it.discriminacao}</td>
                      <td className="px-3 py-1.5 text-center text-xs">{it.unidade || '-'}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{fmtNum(it.quantidade)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{fmtBRL(it.precoUnitario)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{fmtBRL(it.precoTotal)}</td>
                    </tr>
                  );
                })}
              </tbody>
              {totalGeral > 0 && (
                <tfoot className="bg-emerald-50 font-bold text-gray-900">
                  <tr>
                    <td colSpan={5} className="px-3 py-2 text-right">Total Geral:</td>
                    <td className="px-3 py-2 text-right tabular-nums text-emerald-700">{fmtBRL(totalGeral)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
