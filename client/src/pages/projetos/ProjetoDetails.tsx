import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Pencil, Check, Circle } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

const FASES = [
  { key: 'ESTUDO_PRELIMINAR', label: 'Estudo Preliminar' },
  { key: 'PROJETO_BASICO',    label: 'Projeto Básico' },
  { key: 'PROJETO_EXECUTIVO', label: 'Projeto Executivo' },
  { key: 'ORCAMENTO',         label: 'Orçamento' },
  { key: 'CRONOGRAMA',        label: 'Cronograma' },
  { key: 'APROVADO',          label: 'Aprovado' },
];

const STATUS_LABELS: Record<string, string> = {
  EM_ELABORACAO: 'Em Elaboração', EM_REVISAO: 'Em Revisão',
  APROVADO: 'Aprovado', ARQUIVADO: 'Arquivado',
};

export default function ProjetoDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const podeEditar = user?.role === 'ADMIN' || user?.role === 'GESTOR';

  const { data: p, isLoading } = useQuery({
    queryKey: ['projeto', id],
    queryFn: async () => (await api.get(`/projetos/${id}`)).data,
    enabled: Boolean(id),
  });

  if (isLoading) return <div className="text-center py-10 text-gray-400">Carregando...</div>;
  if (!p) return <div className="text-center py-10 text-gray-400">Não encontrado.</div>;

  const faseAtualIdx = FASES.findIndex(f => f.key === p.fase);

  function fmtMoeda(v: number | string | null) {
    if (v === null || v === undefined) return '—';
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/projetos')} className="p-2 hover:bg-gray-100 rounded-lg"><ArrowLeft size={20} /></button>
          <h1 className="text-2xl font-bold" style={{ color: '#0F2B46' }}>{p.titulo}</h1>
        </div>
        {podeEditar && (
          <button onClick={() => navigate(`/projetos/${p.id}/editar`)} className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm" style={{ background: '#0D8A72' }}>
            <Pencil size={16} /> Editar
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6 mb-4">
        <div className="flex flex-wrap gap-2 mb-4">
          <span className="px-2 py-1 rounded text-xs font-medium bg-emerald-50 text-emerald-700">
            {STATUS_LABELS[p.status] ?? p.status}
          </span>
        </div>
        {p.descricao && <p className="text-gray-700 mb-4">{p.descricao}</p>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm pt-4 border-t border-gray-100">
          <div>
            <div className="text-gray-500 text-xs">Valor Estimado</div>
            <div className="font-medium text-gray-800">{fmtMoeda(p.valorEstimado)}</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Data de Entrega</div>
            <div className="font-medium text-gray-800">{p.dataEntrega ? new Date(p.dataEntrega).toLocaleDateString('pt-BR') : '—'}</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Responsável</div>
            <div className="font-medium text-gray-800">{p.responsavel?.name ?? '—'}</div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-6">Timeline das Fases</h2>
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          {FASES.map((f, idx) => {
            const concluida = idx < faseAtualIdx;
            const atual = idx === faseAtualIdx;
            const cor = concluida || atual ? '#0D8A72' : '#D1D5DB';
            return (
              <div key={f.key} className="flex md:flex-col items-center md:flex-1 gap-3 md:gap-2 relative">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0"
                  style={{ background: cor }}
                >
                  {concluida ? <Check size={18} /> : atual ? <Circle size={18} fill="white" /> : <span className="text-xs">{idx + 1}</span>}
                </div>
                <div className="text-xs md:text-center">
                  <div className={`font-medium ${atual ? 'text-teal-700' : concluida ? 'text-gray-700' : 'text-gray-400'}`}>
                    {f.label}
                  </div>
                </div>
                {idx < FASES.length - 1 && (
                  <div className="hidden md:block absolute top-5 left-[calc(50%+20px)] w-[calc(100%-40px)] h-0.5" style={{ background: concluida ? '#0D8A72' : '#D1D5DB' }} />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
