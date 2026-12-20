import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import AppLayout from './layouts/AppLayout'
import Login from './pages/Login'
import Register from './pages/Register'
import StudentDashboard from './pages/StudentDashboard'
import EquipmentList from './pages/EquipmentList'
import EquipmentDetail from './pages/EquipmentDetail'
import ScanCheckoutReturn from './pages/ScanCheckoutReturn'
import InchargeDashboard from './pages/InchargeDashboard'
import PendingInspections from './pages/PendingInspections'
import AdminDashboard from './pages/AdminDashboard'
import Bookings from './pages/Bookings'
import MyTransactions from './pages/MyTransactions'
import ProtectedRoute from './components/ProtectedRoute'
import RoleGuard from './components/RoleGuard'
import { useAuth } from './context/useAuth'

function RoleDashboard() {
  const { user } = useAuth()
  if (user?.role === 'admin') return <AdminDashboard />
  if (user?.role === 'incharge') return <InchargeDashboard />
  return <StudentDashboard />
}

function AppRoutes() {
  const { isAuthenticated, loading } = useAuth()

  if (loading) {
    return <div className="grid min-h-screen place-items-center text-sm text-slate-500">Loading Equip Lab…</div>
  }

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/register" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Register />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<RoleDashboard />} />
          <Route element={<RoleGuard roles={['student']} />}>
            <Route path="/checkout" element={<ScanCheckoutReturn />} />
            <Route path="/transactions" element={<MyTransactions />} />
          </Route>
          <Route path="/equipment" element={<EquipmentList />} />
          <Route path="/equipment/:id" element={<EquipmentDetail />} />
          <Route path="/bookings" element={<Bookings />} />
          <Route element={<RoleGuard roles={['incharge', 'admin']} />}>
            <Route path="/inspections" element={<PendingInspections />} />
          </Route>
        </Route>
      </Route>
      <Route path="/" element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />} />
      <Route path="*" element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
