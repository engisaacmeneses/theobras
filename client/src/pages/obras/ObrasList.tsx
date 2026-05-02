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
  MOBILIDADE: 'Mobilidade',
  INFRAESTRUTURA: 'Infraestrutura',
  EDIFICACAO: 'Edificação',
  PAVIMENTACAO: 'Pavimentação',
  SANEAMENTO: 'Saneamento',
};

const STATUS_LABELS: Record<string, string> = {
  PLANEJADA: 'Planejada',
  EM_LICITACAO: 'Em Licitação',
  EM_ANDAMENTO: 'Em Andamento',
  PARALISADA: 'Paralisada',
  CONCLUIDA: 'Concluída',
  CANCELADA: 'Cancelada',
};

const STATUS_COR: Record<string, string> = {
  PLANEJADA:    'bg-gray-100 text-gray-700',
  EM_LICITACAO: 'bg-blue-100 text-blue-700',
  EM_ANDAMENTO: 'bg-emerald-100 text-emerald-700',
  PARALISADA:   'bg-yellow-100 text-yellow-800',
  CONCLUIDA:    'bg-teal-100 text-teal-800',
  CANCELADA:    'bg-red-100 text-red-700',
};

const TIPO_COR: Record<string, string> = {
  MOBILIDADE:     'bg-teal-50 text-teal-700',
  INFRAESTRUTURA: 'bg-indigo-50 text-indigo-700',
  EDIFICACAO:     'bg-orange-50 text-orange-700',
  PAVIMENTACAO:   'bg-slate-100 text-slate-700',
  SANEAMENTO:     'bg-purple-50 text-purple-700',
};

type Obra = {
  id: string;
  titulo: string;
  tipo: string;
  status: string;
  valor: number | string | null;
  percentualExecutado: number;
};

export default function ObrasList() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();

  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [tipo, setTipo] = useState('');
  const [status, setStatus] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  const podeEditar = user?.role === 'ADMIN' || user?.role === 'GESTOR' || user?.role === 'FISCAL';
  const podeCriar = podeEditar;
  const podeExcluir = user?.role === 'ADMIN';

  const { data, isLoading } = useQuery({
    queryKey: ['obras', { page, q, tipo, status }],
    queryFn: async () => {
      const params: Record<string, string> = { page: String(page), limit: '10' };
      if (q) params.q = q;
      if (tipo) params.tipo = tipo;
      if (status) params.status = status;
      const res = await api.get('/obras', { params });
      return res.data as { obras: Obra[]; total: number };
    },
  });

  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/obras/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['obras'] }); toast.success('Obra excluída.'); },
    onError: () => toast.error('Erro ao excluir obra.'),
  });

  async function baixarTemplate() {
    const res = await api.get('/obras/template', { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo_obras.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  }

  function fmtMoeda(v: number | string | null) {
    if (v === null || v === undefined) return '—';
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  const obras = data?.obras ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 10);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold" style={{ color: '#0F2B46' }}>Obras</h1>
        <div className="flex flex-wrap gap-2">
          {podeEditar && (
            <button
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
            >
              <Upload size={16} /> Importar Planilha
            </button>
          )}
          <button
            onClick={baixarTemplate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
          >
            <Download size={16} /> Baixar Modelo
          </button>
          {podeCriar && (
            <button
              onClick={() => navigate('/obras/novo')}
              className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm"
              style={{ background: '#0D8A72' }}
            >
              <Plus size={16} /> Nova Obra
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4 mb-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por título..."
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <select
          value={tipo}
          onChange={(e) => { setTipo(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm min-w-[160px]"
        >
          <option value="">Todos os tipos</option>
          {Object.entries(TIPO_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm min-w-[160px]"
        >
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
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Valor</th>
                <th className="px-4 py-3">Progresso</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr><td colSpan={6} className="text-center py-10 text-gray-400">Carregando...</td></tr>
              ) : obras.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-10 text-gray-400">Nenhuma obra encontrada.</td></tr>
              ) : obras.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{o.titulo}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${TIPO_COR[o.tipo] ?? ''}`}>
                      {TIPO_LABELS[o.tipo] ?? o.tipo}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_COR[o.status] ?? ''}`}>
                      {STATUS_LABELS[o.status] ?? o.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{fmtMoeda(o.valor)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden min-w-[80px]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${o.percentualExecutado}%`, background: '#0D8A72' }}
                        />
                      </div>
                      <span className="text-xs text-gray-600 w-10">{Math.round(o.percentualExecutado)}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => navigate(`/obras/${o.id}`)}
                        className="p-1.5 text-gray-500 hover:text-teal-700 hover:bg-teal-50 rounded"
                        title="Ver detalhes"
                      ><Eye size={16} /></button>
                      {podeEditar && (
                        <button
                          onClick={() => navigate(`/obras/${o.id}/editar`)}
                          className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded"
                          title="Editar"
                        ><Pencil size={16} /></button>
                      )}
                      {podeExcluir && (
                        <button
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Excluir obra',
                              message: `Tem certeza que deseja excluir "${o.titulo}"? Esta ação não pode ser desfeita.`,
                              confirmLabel: 'Excluir',
                            });
                            if (ok) del.mutate(o.id);
                          }}
                          className="p-1.5 text-gray-500 hover:text-red-700 hover:bg-red-50 rounded"
                          title="Excluir"
                        ><Trash2 size={16} /></button>
                      )}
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
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 border border-gray-300 rounded disabled:opacity-50"
              >Anterior</button>
              <span className="text-gray-600">Página {page} de {totalPages}</span>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1 border border-gray-300 rounded disabled:opacity-50"
              >Próxima</button>
            </div>
          </div>
        )}
      </div>

      {importOpen && (
        <ImportModal
          recurso="obras"
          onClose={() => setImportOpen(false)}
          onSuccess={() => {
            setImportOpen(false);
            qc.invalidateQueries({ queryKey: ['obras'] });
          }}
        />
      )}
    </div>
  );
}
