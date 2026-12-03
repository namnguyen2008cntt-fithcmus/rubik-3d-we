import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { GlobalNavbar } from './components/GlobalNavbar'
import { AuthProvider } from './contexts/AuthContext'
import { RubikGamePage } from './games/rubik/RubikGamePage'
import { HomePage } from './pages/HomePage'
import { LeaderboardPage } from './pages/LeaderboardPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-dvh w-full flex-col bg-slate-950 text-slate-100">
          <GlobalNavbar />

          <div className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/games/rubik" element={<RubikGamePage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </div>
      </BrowserRouter>
    </AuthProvider>
  )
}
