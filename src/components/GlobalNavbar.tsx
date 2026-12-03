import { Gamepad2, LayoutGrid, LogOut, Sparkles, Trophy } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/useAuth'

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 8.3 2.5 5.1 4.6 3.6 7.4z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.6-1.9 1.1-3.4 1.1-3.9 0-5.2-2.5-5.5-3.7l-3.2 2.5c1.5 2.9 4.7 4.8 8.7 4.8z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.2-1.1 2.2-2.1 2.9l2.9 2.4c1.7-1.6 2.8-4 2.8-7.6z"
      />
    </svg>
  )
}

export function GlobalNavbar() {
  const location = useLocation()
  const { user, profile, isLoading, isConfigured, signInWithGoogle, signOut } = useAuth()

  const isStoreActive =
    location.pathname === '/' || location.pathname.startsWith('/games/')
  const isLeaderboardActive = location.pathname.startsWith('/leaderboard')

  const initialLetter = (profile?.displayName ?? 'U').trim().charAt(0).toUpperCase()

  return (
    <header className="sticky top-0 z-50 h-16 w-full border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-[1500px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Cụm Trái: Logo Arcade Game Hub + Menu điều hướng */}
        <div className="flex min-w-0 items-center gap-4 sm:gap-6">
          <Link
            to="/"
            className="group flex shrink-0 items-center gap-2.5 rounded-xl focus:outline-none"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-violet-600 shadow-lg shadow-cyan-500/25 transition group-hover:scale-105">
              <Gamepad2 className="h-5 w-5 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="bg-gradient-to-r from-white via-cyan-100 to-cyan-300 bg-clip-text text-sm font-black tracking-tight text-transparent sm:text-base">
                Arcade Game Hub
              </span>
              <span className="hidden text-[10px] font-medium text-slate-400 sm:block">
                3D Speed &amp; Brain Arena
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1 rounded-xl border border-slate-800/90 bg-slate-900/75 p-1">
            <Link
              to="/"
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition sm:px-3 ${
                isStoreActive
                  ? 'bg-slate-800 text-cyan-300 shadow-sm ring-1 ring-cyan-500/40'
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
              <span>Kho Game</span>
            </Link>

            <Link
              to="/leaderboard"
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition sm:px-3 ${
                isLeaderboardActive
                  ? 'bg-slate-800 text-amber-300 shadow-sm ring-1 ring-amber-500/40'
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 shrink-0" />
              <span>Bảng xếp hạng</span>
            </Link>
          </nav>
        </div>

        {/* Cụm Phải: Tài khoản Google + Huy hiệu Level & Thanh tiến độ XP */}
        <div className="flex shrink-0 items-center gap-2.5">
          {isLoading ? (
            <div className="h-9 w-36 animate-pulse rounded-xl border border-slate-800 bg-slate-900/80" />
          ) : user && profile ? (
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Huy hiệu Level & Thanh tiến độ XP */}
              <div
                title={`Tổng tích lũy: ${profile.xp} XP (Tiến độ cấp hiện tại: ${profile.xpIntoLevel}/${profile.xpNeededForNextLevel} XP)`}
                className="flex flex-col gap-1 rounded-xl border border-slate-800 bg-slate-900/85 px-2.5 py-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-extrabold text-amber-300">
                    <Sparkles className="h-3 w-3 text-amber-400" />
                    Lv.{profile.level}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-cyan-300">
                    {profile.xp} XP
                  </span>
                </div>
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800 sm:w-28">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-500"
                    style={{ width: `${profile.currentLevelProgressPct}%` }}
                  />
                </div>
              </div>

              {/* Avatar & Tên người chơi */}
              <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/75 py-1 pr-2.5 pl-1.5">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-lg object-cover ring-1 ring-cyan-500/40"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 text-xs font-black text-white">
                    {initialLetter}
                  </div>
                )}
                <span className="hidden max-w-[120px] truncate text-xs font-semibold text-slate-200 md:inline">
                  {profile.displayName}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void signOut()}
                title="Đăng xuất tài khoản"
                className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/85 px-2.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-rose-500/50 hover:bg-slate-800 hover:text-rose-300 active:scale-95"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!isConfigured}
              onClick={() => void signInWithGoogle()}
              title={
                isConfigured
                  ? 'Đăng nhập bằng tài khoản Google để lưu kỷ lục & tích lũy XP'
                  : 'Chưa cấu hình khóa VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY'
              }
              className="flex items-center gap-2 rounded-xl border border-slate-700/90 bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:border-cyan-500/60 hover:bg-slate-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
            >
              <GoogleIcon />
              <span>Đăng nhập Google</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
