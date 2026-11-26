import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import OpenSlotsPage from './pages/employee/OpenSlotsPage';
import MyOTPage from './pages/employee/MyOTPage';
import CreateSlotPage from './pages/manager/CreateSlotPage';
import EditSlotPage from './pages/manager/EditSlotPage';
import SlotsPage from './pages/manager/SlotsPage';
import SlotDetailPage from './pages/manager/SlotDetailPage';
import UsersPage from './pages/admin/UsersPage';
import AuditLogPage from './pages/admin/AuditLogPage';
import ReportPage from './pages/shared/ReportPage';

function HomePage() {
  const { user } = useAuth();
  if (user.role === 'employee') return <OpenSlotsPage />;
  if (user.role === 'manager') return <SlotsPage />;
  return <UsersPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<HomePage />} />
          <Route
            path="my-ot"
            element={
              <ProtectedRoute roles={['employee']}>
                <MyOTPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="slots/new"
            element={
              <ProtectedRoute roles={['manager']}>
                <CreateSlotPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="slots/:id"
            element={
              <ProtectedRoute roles={['manager']}>
                <SlotDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="slots/:id/edit"
            element={
              <ProtectedRoute roles={['manager']}>
                <EditSlotPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="reports"
            element={
              <ProtectedRoute roles={['admin', 'manager']}>
                <ReportPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="audit-log"
            element={
              <ProtectedRoute roles={['admin']}>
                <AuditLogPage />
              </ProtectedRoute>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
