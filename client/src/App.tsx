import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ConfirmProvider } from './contexts/ConfirmContext';
import NotFound from './pages/NotFound';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import MapaObras from './pages/MapaObras';
import ObrasList from './pages/obras/ObrasList';
import ObraForm from './pages/obras/ObraForm';
import ObraDetails from './pages/obras/ObraDetails';
import ManutencaoList from './pages/manutencao/ManutencaoList';
import ManutencaoForm from './pages/manutencao/ManutencaoForm';
import ManutencaoDetails from './pages/manutencao/ManutencaoDetails';
import ProjetosList from './pages/projetos/ProjetosList';
import ProjetoForm from './pages/projetos/ProjetoForm';
import ProjetoDetails from './pages/projetos/ProjetoDetails';
import Relatorios from './pages/Relatorios';
import PublicoHome from './pages/publico/PublicoHome';
import PublicoObraDetails from './pages/publico/PublicoObraDetails';
import UserManagement from './pages/admin/UserManagement';

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
       <ConfirmProvider>
      <BrowserRouter>
        <Routes>
          {/* Rotas públicas (sem Layout, sem autenticação) */}
          <Route path="/login" element={<Login />} />
          <Route path="/publico" element={<PublicoHome />} />
          <Route path="/publico/obras/:id" element={<PublicoObraDetails />} />

          {/* Rotas protegidas — todas dentro do Layout */}
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/mapa" element={<MapaObras />} />
            <Route path="/obras" element={<ObrasList />} />
            <Route path="/obras/novo" element={<ObraForm />} />
            <Route path="/obras/:id/editar" element={<ObraForm />} />
            <Route path="/obras/:id" element={<ObraDetails />} />
            <Route path="/manutencao" element={<ManutencaoList />} />
            <Route path="/manutencao/novo" element={<ManutencaoForm />} />
            <Route path="/manutencao/:id/editar" element={<ManutencaoForm />} />
            <Route path="/manutencao/:id" element={<ManutencaoDetails />} />
            <Route path="/projetos" element={<ProjetosList />} />
            <Route path="/projetos/novo" element={<ProjetoForm />} />
            <Route path="/projetos/:id/editar" element={<ProjetoForm />} />
            <Route path="/projetos/:id" element={<ProjetoDetails />} />
            <Route path="/relatorios" element={<Relatorios />} />
            <Route
              path="/usuarios"
              element={
                <ProtectedRoute roles={['ADMIN']}>
                  <UserManagement />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
       </ConfirmProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
