import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { GlobalNavbar } from './components/GlobalNavbar'
import { AuthProvider } from './contexts/AuthContext'
import { CaroGamePage } from './games/caro/CaroGamePage'
import { RubikGamePage } from './games/rubik/RubikGamePage'
import { HomePage } from './pages/HomePage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { MyProfileRedirect, ProfilePage } from './pages/ProfilePage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-dvh w-full flex-col bg-[#FAF7F2] text-stone-800">
          <GlobalNavbar />

          <div className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/games/rubik" element={<RubikGamePage />} />
              <Route path="/games/caro" element={<CaroGamePage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/profile" element={<MyProfileRedirect />} />
              <Route path="/profile/:userId" element={<ProfilePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </div>
      </BrowserRouter>
    </AuthProvider>
  )
}
