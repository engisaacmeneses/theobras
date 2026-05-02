import { useRef, useState } from 'react';
import { Sparkles, Upload, X, Loader2, FileText, Image as ImageIcon, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

type Props = {
  onExtraido: (dados: Record<string, unknown>, avisos: string[], arquivos: File[]) => void;
};

const ACEITOS = '.pdf,.png,.jpg,.jpeg,.webp';
const MAX_ARQUIVOS = 10;

export default function ExtracaoIA({ onExtraido }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function adicionar(files: FileList | null) {
    if (!files) return;
    const novos = Array.from(files);
    setArquivos((prev) => [...prev, ...novos].slice(0, MAX_ARQUIVOS));
  }
  function remover(i: number) {
    setArquivos((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function extrair() {
    if (arquivos.length === 0) return;
    setLoading(true);
    setErro(null);
    try {
      const fd = new FormData();
      arquivos.forEach((f) => fd.append('arquivos', f));
      const res = await api.post('/obras/extrair-ia', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180000,
      });
      const { dados, camposPreenchidos, avisos } = res.data;
      onExtraido(dados, avisos ?? [], arquivos);
      toast.success(`IA preencheu ${camposPreenchidos} campos. Revise os dados antes de salvar.`);
      setArquivos([]);
    } catch (err: unknown) {
      const r = (err as { response?: { data?: { message?: string }; status?: number } }).response;
      const msg = r?.data?.message ?? 'Falha na extração com IA.';
      setErro(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-gradient-to-r from-indigo-50 via-violet-50 to-fuchsia-50 border border-indigo-200 rounded-xl p-5">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center text-white shrink-0">
          <Sparkles size={20} />
        </div>
        <div className="flex-1">
          <h2 className="font-bold text-gray-900 flex items-center gap-2">
            Preenchimento Inteligente com IA
            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 bg-indigo-600 text-white rounded">Beta</span>
          </h2>
          <p className="text-sm text-gray-600 mt-0.5">
            Envie o contrato, ordem de serviço e/ou relatório da comissão de licitação. A IA lê os documentos e preenche o formulário automaticamente.
          </p>
        </div>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); adicionar(e.dataTransfer.files); }}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition ${
          dragOver ? 'border-indigo-500 bg-indigo-100/50' : 'border-indigo-300 hover:border-indigo-400 bg-white/50'
        }`}
      >
        <Upload size={20} className="mx-auto text-indigo-500 mb-1.5" />
        <p className="text-sm text-gray-700">
          <span className="font-medium text-indigo-700">Arraste arquivos</span> ou clique para selecionar
        </p>
        <p className="text-xs text-gray-500 mt-0.5">PDF, PNG, JPG, WebP — até {MAX_ARQUIVOS} arquivos</p>
        <input ref={inputRef} type="file" multiple accept={ACEITOS} className="hidden"
          onChange={(e) => { adicionar(e.target.files); e.target.value = ''; }} />
      </div>

      {arquivos.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {arquivos.map((f, i) => (
            <li key={i} className="flex items-center gap-2 px-3 py-2 bg-white rounded-lg border border-indigo-100 text-sm">
              {f.type === 'application/pdf' ? <FileText size={16} className="text-red-500" /> : <ImageIcon size={16} className="text-blue-500" />}
              <span className="flex-1 truncate text-gray-800">{f.name}</span>
              <span className="text-xs text-gray-400">{(f.size / 1024).toFixed(0)} KB</span>
              <button type="button" onClick={() => remover(i)} className="text-gray-400 hover:text-red-600">
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {erro && (
        <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700 flex items-center gap-2">
          <AlertCircle size={16} /> {erro}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-amber-700 flex items-center gap-1.5">
          <AlertCircle size={14} />
          <span><strong>Importante:</strong> sempre revise os campos preenchidos pela IA antes de salvar.</span>
        </div>
        <button
          type="button"
          onClick={extrair}
          disabled={loading || arquivos.length === 0}
          className="inline-flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-indigo-600 to-fuchsia-600 hover:from-indigo-700 hover:to-fuchsia-700 text-white font-medium text-sm rounded-lg disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
          {loading ? 'Analisando documentos...' : 'Preencher com IA'}
        </button>
      </div>
    </div>
  );
}
