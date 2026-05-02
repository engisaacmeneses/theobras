import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Pencil, MapPin, Calendar, User } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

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

export default function ManutencaoDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const podeEditar = user?.role === 'ADMIN' || user?.role === 'GESTOR';

  const { data: m, isLoading } = useQuery({
    queryKey: ['manutencao', id],
    queryFn: async () => (await api.get(`/manutencoes/${id}`)).data,
    enabled: Boolean(id),
  });

  if (isLoading) return <div className="text-center py-10 text-gray-400">Carregando...</div>;
  if (!m) return <div className="text-center py-10 text-gray-400">Não encontrada.</div>;

  const fmtData = (d: string | null) => d ? new Date(d).toLocaleDateString('pt-BR') : '—';

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/manutencao')} className="p-2 hover:bg-gray-100 rounded-lg"><ArrowLeft size={20} /></button>
          <h1 className="text-2xl font-bold" style={{ color: '#0F2B46' }}>{m.titulo}</h1>
        </div>
        {podeEditar && (
          <button onClick={() => navigate(`/manutencao/${m.id}/editar`)} className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm" style={{ background: '#0D8A72' }}>
            <Pencil size={16} /> Editar
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          <span className="px-2 py-1 rounded text-xs font-medium bg-teal-50 text-teal-700">{TIPO_LABELS[m.tipo] ?? m.tipo}</span>
          <span className="px-2 py-1 rounded text-xs font-medium bg-emerald-50 text-emerald-700">{STATUS_LABELS[m.status] ?? m.status}</span>
          <span className={`px-2 py-1 rounded text-xs font-medium ${PRIO_COR[m.prioridade] ?? ''}`}>
            Prioridade {PRIO_LABELS[m.prioridade] ?? m.prioridade}
          </span>
        </div>
        {m.descricao && <p className="text-gray-700">{m.descricao}</p>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-100 text-sm">
          <div className="flex items-start gap-3">
            <Calendar size={18} className="text-gray-400 mt-0.5" />
            <div>
              <div className="text-gray-500 text-xs">Abertura / Conclusão</div>
              <div className="font-medium text-gray-800">{fmtData(m.dataAbertura)} → {fmtData(m.dataConclusao)}</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin size={18} className="text-gray-400 mt-0.5" />
            <div>
              <div className="text-gray-500 text-xs">Endereço</div>
              <div className="font-medium text-gray-800">{m.endereco ?? '—'}{m.bairro ? ` — ${m.bairro}` : ''}</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <User size={18} className="text-gray-400 mt-0.5" />
            <div>
              <div className="text-gray-500 text-xs">Responsável</div>
              <div className="font-medium text-gray-800">{m.responsavel?.name ?? '—'}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
