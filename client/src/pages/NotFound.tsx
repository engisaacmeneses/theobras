import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: '#F0F4F7' }}>
      <div className="bg-white rounded-xl shadow-sm p-10 max-w-md text-center">
        <div className="text-7xl font-bold mb-2" style={{ color: '#0F2B46' }}>404</div>
        <h1 className="text-xl font-semibold text-gray-800 mb-2">Página não encontrada</h1>
        <p className="text-gray-500 text-sm mb-6">
          A página que você está procurando não existe ou foi movida.
        </p>
        <Link to="/dashboard"
          className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm"
          style={{ background: '#0D8A72' }}>
          <Home size={16} /> Voltar ao Dashboard
        </Link>
      </div>
    </div>
  );
}
