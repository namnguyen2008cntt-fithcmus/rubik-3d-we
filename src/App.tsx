import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Footer } from './components/Footer'
import { GlobalNavbar } from './components/GlobalNavbar'
import { AuthProvider } from './contexts/AuthContext'
import { CaroGamePage } from './games/caro/CaroGamePage'
import { RubikGamePage } from './games/rubik/RubikGamePage'
import { SudokuGamePage } from './games/sudoku/SudokuGamePage'
import { HomePage } from './pages/HomePage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { MyProfileRedirect, ProfilePage } from './pages/ProfilePage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen w-full flex-col bg-[#FAF7F2] text-stone-800">
          <GlobalNavbar />

          <main className="flex flex-1 flex-col">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/games/rubik" element={<RubikGamePage />} />
              <Route path="/games/sudoku" element={<SudokuGamePage />} />
              <Route path="/games/caro" element={<CaroGamePage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/profile" element={<MyProfileRedirect />} />
              <Route path="/profile/:userId" element={<ProfilePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>

          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  )
}
