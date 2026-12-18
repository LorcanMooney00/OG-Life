import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { RequireAuth } from './components/RequireAuth'
import OgLifeApp from './OgLifeApp'
import LoginPage from './pages/LoginPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import SettingsPage from './pages/SettingsPage'

function App() {
  const { search } = useLocation()
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/app/settings" element={<SettingsPage />} />
          <Route path="/app" element={<OgLifeApp />} />
        </Route>
        <Route
          path="/"
          element={<Navigate to={{ pathname: '/app', search }} replace />}
        />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
    </div>
  )
}

export default App
