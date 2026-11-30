import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import CommandCenter from './pages/CommandCenter'
import Bills from './pages/Bills'
import Renewals from './pages/Renewals'
import Documents from './pages/Documents'
import Approvals from './pages/Approvals'
import ActivityLogs from './pages/ActivityLogs'
import Login from './pages/Login'
import Register from './pages/Register'
import { AuthProvider, useAuth } from './context/AuthContext'

function ProtectedLayout() {
  const { user, loading } = useAuth()

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#090d1b] text-slate-300">Loading your workspace...</div>
  }

  return user ? <Outlet /> : <Navigate to="/login" replace />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/tasks" element={<CommandCenter />} />
        <Route path="/bills" element={<Bills />} />
        <Route path="/renewals" element={<Renewals />} />
        <Route path="/documents" element={<Documents />} />
        <Route path="/approvals" element={<Approvals />} />
        <Route path="/activity" element={<ActivityLogs />} />
        <Route path="/activities" element={<ActivityLogs />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
