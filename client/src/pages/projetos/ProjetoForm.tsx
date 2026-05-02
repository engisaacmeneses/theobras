import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

const FASES = ['ESTUDO_PRELIMINAR', 'PROJETO_BASICO', 'PROJETO_EXECUTIVO', 'ORCAMENTO', 'CRONOGRAMA', 'APROVADO'];
const STATUS = ['EM_ELABORACAO', 'EM_REVISAO', 'APROVADO', 'ARQUIVADO'];

type FormState = {
  titulo: string; descricao: string; fase: string; status: string;
  valorEstimado: string; dataEntrega: string;
};

const empty: FormState = {
  titulo: '', descricao: '', fase: 'ESTUDO_PRELIMINAR', status: 'EM_ELABORACAO',
  valorEstimado: '', dataEntrega: '',
};

export default function ProjetoForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const editing = Boolean(id);
  const [form, setForm] = useState<FormState>(empty);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) return;
    api.get(`/projetos/${id}`).then(res => {
      const p = res.data;
      setForm({
        titulo: p.titulo ?? '', descricao: p.descricao ?? '',
        fase: p.fase ?? 'ESTUDO_PRELIMINAR', status: p.status ?? 'EM_ELABORACAO',
        valorEstimado: p.valorEstimado?.toString() ?? '',
        dataEntrega: p.dataEntrega ? p.dataEntrega.substring(0, 10) : '',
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
        fase: form.fase, status: form.status,
        valorEstimado: form.valorEstimado ? Number(form.valorEstimado) : undefined,
        dataEntrega: form.dataEntrega ? new Date(form.dataEntrega).toISOString() : undefined,
      };
      if (editing) { await api.put(`/projetos/${id}`, payload); toast.success('Projeto atualizado.'); }
      else { await api.post('/projetos', payload); toast.success('Projeto criado.'); }
      navigate('/projetos');
    } catch {
      setError('Erro ao salvar.');
      toast.error('Erro ao salvar projeto.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/projetos')} className="p-2 hover:bg-gray-100 rounded-lg"><ArrowLeft size={20} /></button>
        <h1 className="text-2xl font-bold" style={{ color: '#0F2B46' }}>
          {editing ? 'Editar Projeto' : 'Novo Projeto'}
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Fase *</label>
            <select value={form.fase} onChange={e => set('fase', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
              {FASES.map(f => <option key={f} value={f}>{f.replace(/_/g, ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status *</label>
            <select value={form.status} onChange={e => set('status', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
              {STATUS.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Valor Estimado (R$)</label>
            <input type="number" min={0} step="0.01" value={form.valorEstimado} onChange={e => set('valorEstimado', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Data de Entrega</label>
            <input type="date" value={form.dataEntrega} onChange={e => set('dataEntrega', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
          <button type="button" onClick={() => navigate('/projetos')} className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">Cancelar</button>
          <button type="submit" disabled={loading} className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm disabled:opacity-60" style={{ background: '#0D8A72' }}>
            <Save size={16} /> {loading ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  );
}
