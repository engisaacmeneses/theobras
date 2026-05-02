import { useRef, useState } from 'react';
import { Save, Plus, X, Image as ImageIcon } from 'lucide-react';
import api from '../../services/api';

const CLIMAS = ['Ensolarado', 'Parcialmente Nublado', 'Nublado', 'Chuvoso', 'Tempestade'];
const LIMITE_FOTOS = 10;

type Props = {
  obraId: string;
  onSuccess: () => void;
  onCancel: () => void;
};

export default function DiarioForm({ obraId, onSuccess, onCancel }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [data, setData] = useState(new Date().toISOString().substring(0, 10));
  const [descricao, setDescricao] = useState('');
  const [clima, setClima] = useState('Ensolarado');
  const [observacoes, setObservacoes] = useState('');
  const [atividadeInput, setAtividadeInput] = useState('');
  const [atividades, setAtividades] = useState<string[]>([]);
  const [fotos, setFotos] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addAtividade() {
    const v = atividadeInput.trim();
    if (!v) return;
    setAtividades(prev => [...prev, v]);
    setAtividadeInput('');
  }
  function removeAtividade(i: number) {
    setAtividades(prev => prev.filter((_, idx) => idx !== i));
  }
  function onFilesPicked(files: FileList | null) {
    if (!files) return;
    const novas = Array.from(files);
    setFotos(prev => [...prev, ...novas].slice(0, LIMITE_FOTOS));
  }
  function removerFoto(i: number) {
    setFotos(prev => prev.filter((_, idx) => idx !== i));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!descricao.trim()) { setError('Descrição é obrigatória.'); return; }

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('data', new Date(data).toISOString());
      fd.append('descricao', descricao.trim());
      fd.append('clima', clima);
      fd.append('observacoes', observacoes);
      fd.append('atividades', JSON.stringify(atividades));
      fotos.forEach(f => fd.append('fotos', f));
      await api.post(`/obras/${obraId}/diario`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onSuccess();
    } catch {
      setError('Erro ao salvar registro.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-xl shadow-sm p-6 space-y-5">
      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Data *</label>
          <input type="date" required value={data} onChange={e => setData(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Clima</label>
          <select value={clima} onChange={e => setClima(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
            {CLIMAS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Descrição das atividades do dia *</label>
        <textarea rows={4} required value={descricao} onChange={e => setDescricao(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Atividades realizadas</label>
        <div className="flex gap-2 mb-2">
          <input type="text" value={atividadeInput}
            onChange={e => setAtividadeInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addAtividade(); } }}
            placeholder="Ex: Concretagem da laje do térreo"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          <button type="button" onClick={addAtividade}
            className="inline-flex items-center gap-1 px-3 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 text-sm">
            <Plus size={16} /> Adicionar
          </button>
        </div>
        {atividades.length > 0 && (
          <ul className="space-y-1">
            {atividades.map((a, i) => (
              <li key={i} className="flex items-center justify-between gap-2 px-3 py-2 bg-gray-50 rounded-lg text-sm">
                <span className="text-gray-700">• {a}</span>
                <button type="button" onClick={() => removeAtividade(i)} className="text-gray-400 hover:text-red-600"><X size={14} /></button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Fotos (máx. {LIMITE_FOTOS})</label>
        <input ref={inputRef} type="file" accept="image/*" multiple className="hidden"
          onChange={e => onFilesPicked(e.target.files)} />
        <button type="button" onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 text-sm">
          <ImageIcon size={16} /> Adicionar Fotos
        </button>
        {fotos.length > 0 && (
          <div className="mt-3 grid grid-cols-3 md:grid-cols-5 gap-2">
            {fotos.map((f, i) => (
              <div key={i} className="relative group aspect-square bg-gray-100 rounded-lg overflow-hidden">
                <img src={URL.createObjectURL(f)} alt="" className="w-full h-full object-cover" />
                <button type="button" onClick={() => removerFoto(i)}
                  className="absolute top-1 right-1 w-6 h-6 bg-black/60 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100">
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Observações</label>
        <textarea rows={2} value={observacoes} onChange={e => setObservacoes(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
        <button type="button" onClick={onCancel} className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">
          Cancelar
        </button>
        <button type="submit" disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm disabled:opacity-60"
          style={{ background: '#0D8A72' }}>
          <Save size={16} /> {loading ? 'Salvando...' : 'Salvar Registro'}
        </button>
      </div>
    </form>
  );
}
