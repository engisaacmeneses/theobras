import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, CheckCircle2, Sun, Cloud, CloudRain, CloudLightning, CloudSun, Plus, Trash2, User, X } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import DiarioForm from './DiarioForm';

// Em dev, as fotos ficam em http://localhost:3001/uploads; em prod, o nginx reverse-proxy serve /uploads/* no mesmo host.
const API_HOST = import.meta.env.VITE_UPLOADS_HOST ?? (import.meta.env.VITE_API_URL ? '' : 'http://localhost:3001');

type Registro = {
  id: string;
  data: string;
  descricao: string;
  clima: string | null;
  atividades: string[];
  fotos: string[];
  observacoes: string | null;
  fiscal: { id: string; name: string; email: string };
};

function climaIcon(clima: string | null) {
  switch (clima) {
    case 'Ensolarado': return <Sun size={16} className="text-yellow-500" />;
    case 'Parcialmente Nublado': return <CloudSun size={16} className="text-yellow-600" />;
    case 'Nublado': return <Cloud size={16} className="text-gray-500" />;
    case 'Chuvoso': return <CloudRain size={16} className="text-blue-500" />;
    case 'Tempestade': return <CloudLightning size={16} className="text-indigo-600" />;
    default: return null;
  }
}

function fmtDataLonga(iso: string) {
  const d = new Date(iso);
  const dias = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  return `${dias[d.getDay()]}, ${d.toLocaleDateString('pt-BR')}`;
}

export default function DiarioTimeline({ obraId }: { obraId: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [formOpen, setFormOpen] = useState(false);
  const [busca, setBusca] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [lightbox, setLightbox] = useState<string | null>(null);

  const podeCriar = user && ['FISCAL', 'GESTOR', 'ADMIN'].includes(user.role);
  const podeExcluir = user?.role === 'ADMIN';

  const { data: registros = [], isLoading } = useQuery({
    queryKey: ['diario', obraId, { busca, dataInicio, dataFim }],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (busca) params.busca = busca;
      if (dataInicio) params.dataInicio = dataInicio;
      if (dataFim) params.dataFim = dataFim;
      return (await api.get(`/obras/${obraId}/diario`, { params })).data as Registro[];
    },
  });

  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/obras/${obraId}/diario/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['diario', obraId] }); toast.success('Registro excluído.'); },
    onError: () => toast.error('Erro ao excluir registro.'),
  });

  if (formOpen) {
    return (
      <DiarioForm
        obraId={obraId}
        onCancel={() => setFormOpen(false)}
        onSuccess={() => { setFormOpen(false); qc.invalidateQueries({ queryKey: ['diario', obraId] }); toast.success('Registro adicionado ao diário.'); }}
      />
    );
  }

  return (
    <div>
      <div className="bg-white rounded-xl shadow-sm p-4 mb-4 flex flex-wrap items-end gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" placeholder="Buscar na descrição..." value={busca}
            onChange={e => setBusca(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">De</label>
          <input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Até</label>
          <input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </div>
        {podeCriar && (
          <button onClick={() => setFormOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm ml-auto"
            style={{ background: '#0D8A72' }}>
            <Plus size={16} /> Novo Registro
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="text-center py-10 text-gray-400">Carregando...</div>
      ) : registros.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm p-10 text-center text-gray-400 text-sm">
          Nenhum registro no diário ainda.
        </div>
      ) : (
        <div className="relative pl-6 md:pl-8">
          <div className="absolute left-2 md:left-3 top-0 bottom-0 w-0.5 bg-gray-200" />
          <div className="space-y-4">
            {registros.map(r => (
              <div key={r.id} className="relative">
                <div className="absolute -left-6 md:-left-8 top-4 w-4 h-4 rounded-full border-4 border-white" style={{ background: '#0D8A72' }} />
                <div className="bg-white rounded-xl shadow-sm p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-800">{fmtDataLonga(r.data)}</span>
                      {r.clima && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-700">
                          {climaIcon(r.clima)} {r.clima}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                        <User size={14} /> {r.fiscal?.name ?? '—'}
                      </span>
                      {podeExcluir && (
                        <button
                          onClick={async () => {
                            const ok = await confirm({ title: 'Excluir registro', message: 'Tem certeza que deseja excluir este registro do diário? Esta ação não pode ser desfeita.', confirmLabel: 'Excluir' });
                            if (ok) del.mutate(r.id);
                          }}
                          className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"
                          title="Excluir"
                        ><Trash2 size={14} /></button>
                      )}
                    </div>
                  </div>

                  <p className="text-gray-700 text-sm whitespace-pre-wrap mb-3">{r.descricao}</p>

                  {r.atividades.length > 0 && (
                    <ul className="space-y-1 mb-3">
                      {r.atividades.map((a, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                          <CheckCircle2 size={16} className="text-teal-600 mt-0.5 shrink-0" />
                          <span>{a}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {r.fotos.length > 0 && (
                    <div className="grid grid-cols-3 md:grid-cols-5 gap-2 mb-2">
                      {r.fotos.map((f, i) => (
                        <button key={i} type="button" onClick={() => setLightbox(API_HOST + f)}
                          className="aspect-square bg-gray-100 rounded-lg overflow-hidden group">
                          <img src={API_HOST + f} alt=""
                            className="w-full h-full object-cover group-hover:scale-105 transition" />
                        </button>
                      ))}
                    </div>
                  )}

                  {r.observacoes && (
                    <div className="mt-3 pt-3 border-t border-gray-100 text-xs text-gray-500">
                      <span className="font-medium">Obs.:</span> {r.observacoes}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {lightbox && (
        <div onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 cursor-zoom-out">
          <button onClick={() => setLightbox(null)}
            className="absolute top-4 right-4 w-10 h-10 bg-white/10 text-white rounded-full flex items-center justify-center hover:bg-white/20">
            <X size={20} />
          </button>
          <img src={lightbox} alt="" className="max-w-full max-h-full object-contain" />
        </div>
      )}
    </div>
  );
}
