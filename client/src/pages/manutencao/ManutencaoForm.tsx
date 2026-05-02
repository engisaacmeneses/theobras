import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

const TIPOS = ['CORRETIVA', 'PREVENTIVA', 'URGENTE', 'EMERGENCIAL'];
const STATUS = ['PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA', 'CANCELADA'];
const PRIORIDADES = ['BAIXA', 'MEDIA', 'ALTA', 'CRITICA'];

type FormState = {
  titulo: string; descricao: string; tipo: string; status: string; prioridade: string;
  endereco: string; bairro: string; latitude: string; longitude: string;
};

const empty: FormState = {
  titulo: '', descricao: '', tipo: 'CORRETIVA', status: 'PENDENTE', prioridade: 'MEDIA',
  endereco: '', bairro: '', latitude: '', longitude: '',
};

export default function ManutencaoForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const editing = Boolean(id);
  const [form, setForm] = useState<FormState>(empty);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) return;
    api.get(`/manutencoes/${id}`).then(res => {
      const m = res.data;
      setForm({
        titulo: m.titulo ?? '', descricao: m.descricao ?? '',
        tipo: m.tipo ?? 'CORRETIVA', status: m.status ?? 'PENDENTE',
        prioridade: m.prioridade ?? 'MEDIA',
        endereco: m.endereco ?? '', bairro: m.bairro ?? '',
        latitude: m.latitude?.toString() ?? '', longitude: m.longitude?.toString() ?? '',
      });
    });
  }, [id, editing]);

  function set<K extends keyof FormState>(k: K, v: FormState[K]) {
    setForm(prev => ({ ...prev, [k]: v }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.titulo.trim()) { setError('Título é obrigatório.'); return; }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        titulo: form.titulo.trim(),
        descricao: form.descricao || undefined,
        tipo: form.tipo, status: form.status, prioridade: form.prioridade,
        endereco: form.endereco || undefined, bairro: form.bairro || undefined,
        latitude: form.latitude ? Number(form.latitude) : undefined,
        longitude: form.longitude ? Number(form.longitude) : undefined,
      };
      if (editing) { await api.put(`/manutencoes/${id}`, payload); toast.success('Manutenção atualizada.'); }
      else { await api.post('/manutencoes', payload); toast.success('Manutenção criada.'); }
      navigate('/manutencao');
    } catch {
      setError('Erro ao salvar.');
      toast.error('Erro ao salvar manutenção.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/manutencao')} className="p-2 hover:bg-gray-100 rounded-lg"><ArrowLeft size={20} /></button>
        <h1 className="text-2xl font-bold" style={{ color: '#0F2B46' }}>
          {editing ? 'Editar Manutenção' : 'Nova Manutenção'}
        </h1>
      </div>

      {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}

      <form onSubmit={submit} className="bg-white rounded-xl shadow-sm p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Título *</label>
          <input type="text" required value={form.titulo} onChange={e => set('titulo', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Descrição</label>
          <textarea rows={3} value={form.descricao} onChange={e => set('descricao', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tipo *</label>
            <select value={form.tipo} onChange={e => set('tipo', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
              {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status *</label>
            <select value={form.status} onChange={e => set('status', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
              {STATUS.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Prioridade *</label>
            <select value={form.prioridade} onChange={e => set('prioridade', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
              {PRIORIDADES.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Endereço</label>
            <input type="text" value={form.endereco} onChange={e => set('endereco', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Bairro</label>
            <input type="text" value={form.bairro} onChange={e => set('bairro', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Latitude</label>
            <input type="number" step="any" value={form.latitude} onChange={e => set('latitude', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Longitude</label>
            <input type="number" step="any" value={form.longitude} onChange={e => set('longitude', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
          <button type="button" onClick={() => navigate('/manutencao')} className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">Cancelar</button>
          <button type="submit" disabled={loading} className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm disabled:opacity-60" style={{ background: '#0D8A72' }}>
            <Save size={16} /> {loading ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  );
}
