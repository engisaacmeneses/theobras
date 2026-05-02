import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Upload, Download, Eye, Pencil, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import ImportModal from '../../components/ImportModal';

const FASE_LABELS: Record<string, string> = {
  ESTUDO_PRELIMINAR: 'Estudo Preliminar', PROJETO_BASICO: 'Projeto Básico',
  PROJETO_EXECUTIVO: 'Projeto Executivo', ORCAMENTO: 'Orçamento',
  CRONOGRAMA: 'Cronograma', APROVADO: 'Aprovado',
};
const STATUS_LABELS: Record<string, string> = {
  EM_ELABORACAO: 'Em Elaboração', EM_REVISAO: 'Em Revisão',
  APROVADO: 'Aprovado', ARQUIVADO: 'Arquivado',
};
const STATUS_COR: Record<string, string> = {
  EM_ELABORACAO: 'bg-blue-100 text-blue-700',
  EM_REVISAO:    'bg-yellow-100 text-yellow-800',
  APROVADO:      'bg-emerald-100 text-emerald-700',
  ARQUIVADO:     'bg-gray-100 text-gray-600',
};

type Projeto = {
  id: string; titulo: string; fase: string; status: string;
  valorEstimado: number | string | null; dataEntrega: string | null;
};

export default function ProjetosList() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();

  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [fase, setFase] = useState('');
  const [status, setStatus] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  const podeEditar = user?.role === 'ADMIN' || user?.role === 'GESTOR';
  const podeExcluir = user?.role === 'ADMIN';

  const { data, isLoading } = useQuery({
    queryKey: ['projetos', { page, q, fase, status }],
    queryFn: async () => {
      const params: Record<string, string> = { page: String(page), limit: '10' };
      if (q) params.q = q;
      if (fase) params.fase = fase;
      if (status) params.status = status;
      return (await api.get('/projetos', { params })).data as { projetos: Projeto[]; total: number };
    },
  });

  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/projetos/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['projetos'] }); toast.success('Projeto excluído.'); },
    onError: () => toast.error('Erro ao excluir projeto.'),
  });

  async function baixarTemplate() {
    const res = await api.get('/projetos/template', { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url; a.download = 'modelo_projetos.xlsx'; a.click();
    URL.revokeObjectURL(url);
  }

  function fmtMoeda(v: number | string | null) {
    if (v === null || v === undefined) return '—';
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  const lista = data?.projetos ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 10);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold" style={{ color: '#0F2B46' }}>Projetos</h1>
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
            <button onClick={() => navigate('/projetos/novo')} className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm" style={{ background: '#0D8A72' }}>
              <Plus size={16} /> Novo Projeto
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
        <select value={fase} onChange={e => { setFase(e.target.value); setPage(1); }} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
          <option value="">Todas as fases</option>
          {Object.entries(FASE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
          <option value="">Todos os status</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600 text-left text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Título</th>
                <th className="px-4 py-3">Fase</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Valor Estimado</th>
                <th className="px-4 py-3">Entrega</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr><td colSpan={6} className="text-center py-10 text-gray-400">Carregando...</td></tr>
              ) : lista.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-10 text-gray-400">Nenhum projeto encontrado.</td></tr>
              ) : lista.map(p => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{p.titulo}</td>
                  <td className="px-4 py-3 text-gray-700">{FASE_LABELS[p.fase] ?? p.fase}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_COR[p.status] ?? ''}`}>
                      {STATUS_LABELS[p.status] ?? p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{fmtMoeda(p.valorEstimado)}</td>
                  <td className="px-4 py-3 text-gray-700">{p.dataEntrega ? new Date(p.dataEntrega).toLocaleDateString('pt-BR') : '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => navigate(`/projetos/${p.id}`)} className="p-1.5 text-gray-500 hover:text-teal-700 hover:bg-teal-50 rounded"><Eye size={16} /></button>
                      {podeEditar && <button onClick={() => navigate(`/projetos/${p.id}/editar`)} className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded"><Pencil size={16} /></button>}
                      {podeExcluir && <button onClick={async () => {
                        const ok = await confirm({ title: 'Excluir projeto', message: `Tem certeza que deseja excluir "${p.titulo}"? Esta ação não pode ser desfeita.`, confirmLabel: 'Excluir' });
                        if (ok) del.mutate(p.id);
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
        <ImportModal recurso="projetos" onClose={() => setImportOpen(false)}
          onSuccess={() => { setImportOpen(false); qc.invalidateQueries({ queryKey: ['projetos'] }); }} />
      )}
    </div>
  );
}
