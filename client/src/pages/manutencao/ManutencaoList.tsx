import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Upload, Download, Eye, Pencil, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import ImportModal from '../../components/ImportModal';

const TIPO_LABELS: Record<string, string> = {
  CORRETIVA: 'Corretiva', PREVENTIVA: 'Preventiva',
  URGENTE: 'Urgente', EMERGENCIAL: 'Emergencial',
};
const STATUS_LABELS: Record<string, string> = {
  PENDENTE: 'Pendente', EM_ANDAMENTO: 'Em Andamento',
  CONCLUIDA: 'Concluída', CANCELADA: 'Cancelada',
};
const PRIO_LABELS: Record<string, string> = {
  BAIXA: 'Baixa', MEDIA: 'Média', ALTA: 'Alta', CRITICA: 'Crítica',
};
const PRIO_COR: Record<string, string> = {
  BAIXA: 'bg-gray-100 text-gray-700',
  MEDIA: 'bg-yellow-100 text-yellow-800',
  ALTA: 'bg-orange-100 text-orange-800',
  CRITICA: 'bg-red-100 text-red-700',
};
const STATUS_COR: Record<string, string> = {
  PENDENTE: 'bg-gray-100 text-gray-700',
  EM_ANDAMENTO: 'bg-emerald-100 text-emerald-700',
  CONCLUIDA: 'bg-teal-100 text-teal-800',
  CANCELADA: 'bg-red-100 text-red-700',
};

type Manutencao = {
  id: string; titulo: string; tipo: string; status: string;
  prioridade: string; dataAbertura: string;
};

export default function ManutencaoList() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();

  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [tipo, setTipo] = useState('');
  const [status, setStatus] = useState('');
  const [prioridade, setPrioridade] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  const podeEditar = user?.role === 'ADMIN' || user?.role === 'GESTOR';
  const podeExcluir = user?.role === 'ADMIN';

  const { data, isLoading } = useQuery({
    queryKey: ['manutencoes', { page, q, tipo, status, prioridade }],
    queryFn: async () => {
      const params: Record<string, string> = { page: String(page), limit: '10' };
      if (q) params.q = q;
      if (tipo) params.tipo = tipo;
      if (status) params.status = status;
      if (prioridade) params.prioridade = prioridade;
      return (await api.get('/manutencoes', { params })).data as { manutencoes: Manutencao[]; total: number };
    },
  });

  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/manutencoes/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manutencoes'] }); toast.success('Manutenção excluída.'); },
    onError: () => toast.error('Erro ao excluir manutenção.'),
  });

  async function baixarTemplate() {
    const res = await api.get('/manutencoes/template', { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url; a.download = 'modelo_manutencoes.xlsx'; a.click();
    URL.revokeObjectURL(url);
  }

  const lista = data?.manutencoes ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 10);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold" style={{ color: '#0F2B46' }}>Manutenção</h1>
        <div className="flex flex-wrap gap-2">
          {podeEditar && (
            <button onClick={() => setImportOpen(true)} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 text-sm">
              <Upload size={16} /> Importar Planilha
            </button>
          )}
          <button onClick={baixarTemplate} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 text-sm">
            <Download size={16} /> Baixar Modelo
          </button>
          {podeEditar && (
            <button onClick={() => navigate('/manutencao/novo')} className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm" style={{ background: '#0D8A72' }}>
              <Plus size={16} /> Nova Manutenção
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4 mb-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" placeholder="Buscar por título..." value={q}
            onChange={e => { setQ(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </div>
        <select value={tipo} onChange={e => { setTipo(e.target.value); setPage(1); }} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
          <option value="">Todos os tipos</option>
          {Object.entries(TIPO_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
          <option value="">Todos os status</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={prioridade} onChange={e => { setPrioridade(e.target.value); setPage(1); }} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
          <option value="">Todas as prioridades</option>
          {Object.entries(PRIO_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600 text-left text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Título</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Prioridade</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Data Abertura</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr><td colSpan={6} className="text-center py-10 text-gray-400">Carregando...</td></tr>
              ) : lista.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-10 text-gray-400">Nenhuma manutenção encontrada.</td></tr>
              ) : lista.map(m => (
                <tr key={m.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{m.titulo}</td>
                  <td className="px-4 py-3 text-gray-700">{TIPO_LABELS[m.tipo] ?? m.tipo}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${PRIO_COR[m.prioridade] ?? ''}`}>
                      {PRIO_LABELS[m.prioridade] ?? m.prioridade}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_COR[m.status] ?? ''}`}>
                      {STATUS_LABELS[m.status] ?? m.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{new Date(m.dataAbertura).toLocaleDateString('pt-BR')}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => navigate(`/manutencao/${m.id}`)} className="p-1.5 text-gray-500 hover:text-teal-700 hover:bg-teal-50 rounded"><Eye size={16} /></button>
                      {podeEditar && <button onClick={() => navigate(`/manutencao/${m.id}/editar`)} className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded"><Pencil size={16} /></button>}
                      {podeExcluir && <button onClick={async () => {
                        const ok = await confirm({ title: 'Excluir manutenção', message: `Tem certeza que deseja excluir "${m.titulo}"? Esta ação não pode ser desfeita.`, confirmLabel: 'Excluir' });
                        if (ok) del.mutate(m.id);
                      }} className="p-1.5 text-gray-500 hover:text-red-700 hover:bg-red-50 rounded"><Trash2 size={16} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-sm">
            <span className="text-gray-500">{total} registros</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1 border border-gray-300 rounded disabled:opacity-50">Anterior</button>
              <span className="text-gray-600">Página {page} de {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-3 py-1 border border-gray-300 rounded disabled:opacity-50">Próxima</button>
            </div>
          </div>
        )}
      </div>

      {importOpen && (
        <ImportModal recurso="manutencoes" onClose={() => setImportOpen(false)}
          onSuccess={() => { setImportOpen(false); qc.invalidateQueries({ queryKey: ['manutencoes'] }); }} />
      )}
    </div>
  );
}
