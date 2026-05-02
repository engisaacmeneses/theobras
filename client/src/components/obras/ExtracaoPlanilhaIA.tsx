import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Sheet, Upload, X, Loader2, FileSpreadsheet, FileText, AlertCircle, Link as LinkIcon } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

type Props = {
  obraId: string;
  onImportado?: (n: number) => void;
};

const ACEITOS = '.pdf,.xlsx,.xls';

export default function ExtracaoPlanilhaIA({ obraId, onImportado }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const qc = useQueryClient();
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function escolher(files: FileList | null) {
    if (files && files[0]) { setArquivo(files[0]); setUrl(''); }
  }

  async function extrair() {
    if (!arquivo && !url.trim()) return;
    setLoading(true);
    setErro(null);
    try {
      const fd = new FormData();
      if (arquivo) fd.append('arquivo', arquivo);
      if (url.trim()) fd.append('url', url.trim());
      const res = await api.post(`/obras/${obraId}/planilha/extrair-ia`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 600000,  // 10 min — planilha grande pode demorar
      });
      const { importados, avisos } = res.data;
      toast.success(`Planilha importada: ${importados} itens.`);
      if (avisos?.length) toast.info(`Avisos: ${avisos.slice(0, 2).join(' | ')}`);
      qc.invalidateQueries({ queryKey: ['planilha', obraId] });
      setArquivo(null);
      setUrl('');
      onImportado?.(importados);
    } catch (err: unknown) {
      const r = (err as { response?: { data?: { message?: string }; status?: number } }).response;
      const msg = r?.data?.message ?? 'Falha na análise da planilha.';
      setErro(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-gradient-to-r from-teal-50 via-emerald-50 to-cyan-50 border border-teal-200 rounded-xl p-5">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center text-white shrink-0">
          <Sheet size={20} />
        </div>
        <div className="flex-1">
          <h2 className="font-bold text-gray-900 flex items-center gap-2">
            Analisar Planilha Vencedora com IA
            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 bg-teal-600 text-white rounded">Beta</span>
          </h2>
          <p className="text-sm text-gray-600 mt-0.5">
            Envie o orçamento contratado (BM, planilha de quantidades) em PDF, Excel ou link do Google Sheets/Drive.
            A IA extrai todos os itens e popula a tabela abaixo, que servirá de base para as medições.
          </p>
        </div>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); escolher(e.dataTransfer.files); }}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition ${
          dragOver ? 'border-teal-500 bg-teal-100/50' : 'border-teal-300 hover:border-teal-400 bg-white/50'
        }`}
      >
        <Upload size={20} className="mx-auto text-teal-600 mb-1.5" />
        <p className="text-sm text-gray-700">
          <span className="font-medium text-teal-700">Arraste o arquivo</span> ou clique para selecionar
        </p>
        <p className="text-xs text-gray-500 mt-0.5">PDF, XLSX ou XLS — até 50 MB</p>
        <input ref={inputRef} type="file" accept={ACEITOS} className="hidden"
          onChange={(e) => { escolher(e.target.files); e.target.value = ''; }} />
      </div>

      {arquivo && (
        <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-white rounded-lg border border-teal-100 text-sm">
          {arquivo.type === 'application/pdf'
            ? <FileText size={16} className="text-red-500" />
            : <FileSpreadsheet size={16} className="text-emerald-600" />}
          <span className="flex-1 truncate text-gray-800">{arquivo.name}</span>
          <span className="text-xs text-gray-400">{(arquivo.size / 1024).toFixed(0)} KB</span>
          <button type="button" onClick={() => setArquivo(null)} className="text-gray-400 hover:text-red-600">
            <X size={14} />
          </button>
        </div>
      )}

      {/* OU URL */}
      <div className="mt-3">
        <div className="flex items-center gap-2 mb-1.5">
          <div className="h-px flex-1 bg-teal-200" />
          <span className="text-[11px] uppercase tracking-wider text-teal-700 font-medium">ou</span>
          <div className="h-px flex-1 bg-teal-200" />
        </div>
        <label className="block text-xs text-gray-600 mb-1 flex items-center gap-1.5">
          <LinkIcon size={12} /> Link do Google Sheets ou Drive
        </label>
        <input
          type="url"
          value={url}
          onChange={(e) => { setUrl(e.target.value); if (e.target.value) setArquivo(null); }}
          placeholder="https://docs.google.com/spreadsheets/d/... ou https://drive.google.com/file/d/..."
          className="w-full px-3 py-2 border border-teal-200 rounded-lg text-sm bg-white"
        />
        <p className="text-[10px] text-gray-500 mt-1">A planilha precisa estar com permissão pública (qualquer pessoa com o link).</p>
      </div>

      {erro && (
        <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700 flex items-center gap-2">
          <AlertCircle size={16} /> {erro}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-amber-700 flex items-center gap-1.5">
          <AlertCircle size={14} />
          <span><strong>Atenção:</strong> a importação substitui a planilha existente. Revise os itens importados antes de iniciar as medições.</span>
        </div>
        <button
          type="button"
          onClick={extrair}
          disabled={loading || (!arquivo && !url.trim())}
          className="inline-flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-medium text-sm rounded-lg disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Sheet size={16} />}
          {loading ? 'Analisando planilha...' : 'Analisar com IA'}
        </button>
      </div>
    </div>
  );
}
