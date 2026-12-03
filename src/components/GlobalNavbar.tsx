import { Gamepad2, LayoutGrid, LogOut, Music, Sparkles, Trophy, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/useAuth'
import { useSocial } from '../contexts/useSocial'
import { bgmManager } from '../lib/bgm'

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
  const { openFriendsDrawer, pendingIncomingCount } = useSocial()
  const [isBgmPlaying, setIsBgmPlaying] = useState<boolean>(() => bgmManager.isPlaying())

  useEffect(() => {
    return bgmManager.subscribe(setIsBgmPlaying)
  }, [])

  const isStoreActive =
    location.pathname === '/' || location.pathname.startsWith('/games/')
  const isLeaderboardActive = location.pathname.startsWith('/leaderboard')
  const isMyProfileActive = Boolean(
    user && location.pathname === `/profile/${user.id}`,
  )

  const initialLetter = (profile?.displayName ?? 'U').trim().charAt(0).toUpperCase()

  return (
    <header className="sticky top-0 z-50 h-16 w-full border-b border-[#E6DFD3] bg-[#FFFDF9]/95 shadow-xs backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1500px] min-w-0 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        {/* Cụm Trái: Logo GamehubChildren + Menu điều hướng */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-5">
          <Link
            to="/"
            className="group flex shrink-0 items-center gap-2 rounded-xl focus:outline-none sm:gap-2.5"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-teal-600 shadow-sm shadow-amber-600/20 transition group-hover:scale-105 sm:h-9 sm:w-9">
              <Gamepad2 className="h-4 w-4 text-white sm:h-5 sm:w-5" />
            </div>
            <div className="hidden flex-col min-[430px]:flex">
              <span className="text-xs font-black tracking-tight text-stone-800 sm:text-base">
                Gamehub<span className="text-amber-600">Children</span>
              </span>
              <span className="hidden text-[10px] font-medium text-stone-500 md:block">
                Vui Học Tư Duy &amp; Tốc Độ
              </span>
            </div>
          </Link>

          <nav className="flex min-w-0 items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] p-1">
            <Link
              to="/"
              className={`flex min-h-[34px] items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold whitespace-nowrap transition sm:gap-1.5 sm:px-3 sm:text-xs ${
                isStoreActive
                  ? 'bg-white text-amber-700 shadow-xs ring-1 ring-amber-500/30'
                  : 'text-stone-600 hover:bg-white/70 hover:text-stone-800'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
              <span>Kho Game</span>
            </Link>

            <Link
              to="/leaderboard"
              className={`flex min-h-[34px] items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold whitespace-nowrap transition sm:gap-1.5 sm:px-3 sm:text-xs ${
                isLeaderboardActive
                  ? 'bg-white text-teal-700 shadow-xs ring-1 ring-teal-500/30'
                  : 'text-stone-600 hover:bg-white/70 hover:text-stone-800'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Xếp hạng</span>
              <span className="hidden sm:inline">Bảng xếp hạng</span>
            </Link>
          </nav>
        </div>

        {/* Cụm Phải: Nhạc nền BGM toàn trang + Tài khoản Google / Hồ sơ cá nhân */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Nút Bật/Tắt Nhạc nền thư giãn (độc lập với SFX của Rubik) */}
          <button
            type="button"
            onClick={() => bgmManager.toggle()}
            title={
              isBgmPlaying
                ? 'Tắt nhạc nền thư giãn'
                : 'Bật nhạc nền hộp nhạc thư giãn toàn trang'
            }
            aria-label={isBgmPlaying ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
            className={`flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition active:scale-95 ${
              isBgmPlaying
                ? 'border-teal-400 bg-teal-50 text-teal-800 shadow-2xs'
                : 'border-[#E6DFD3] bg-[#F5EFE6] text-stone-600 hover:border-amber-400 hover:bg-white hover:text-stone-800'
            }`}
          >
            <Music
              className={`h-3.5 w-3.5 shrink-0 ${
                isBgmPlaying ? 'animate-bounce text-teal-600' : 'text-stone-500'
              }`}
            />
            <span className="hidden xl:inline">
              {isBgmPlaying ? 'Nhạc nền: Bật' : 'Nhạc nền'}
            </span>
          </button>

          {isLoading ? (
            <div className="h-9 w-24 animate-pulse rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] sm:w-36" />
          ) : user && profile ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Nút Bạn bè + Huy hiệu đếm lời mời kết bạn đang chờ */}
              <button
                type="button"
                onClick={openFriendsDrawer}
                title="Quản lý Bạn bè, Lời mời kết bạn & Mời đấu 1v1"
                className="relative flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] px-2.5 py-1.5 text-xs font-bold text-stone-700 transition hover:border-amber-400 hover:bg-white hover:text-amber-700 active:scale-95"
              >
                <Users className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span className="hidden md:inline">Bạn bè</span>
                {pendingIncomingCount > 0 && (
                  <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow-2xs ring-2 ring-[#FFFDF9]">
                    {pendingIncomingCount > 99 ? '99+' : pendingIncomingCount}
                  </span>
                )}
              </button>

              {/* Huy hiệu Level & Thanh tiến độ XP (bấm mở hồ sơ cá nhân) */}
              <Link
                to={`/profile/${user.id}`}
                title="Xem trang cá nhân & thành tích của bạn"
                className="hidden flex-col gap-1 rounded-xl border border-[#E6DFD3] bg-[#F5EFE6]/80 px-2.5 py-1.5 transition hover:border-amber-400 hover:bg-amber-50/50 sm:flex"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-0.5 font-extrabold text-amber-700">
                    <Sparkles className="h-3 w-3 text-amber-600" />
                    Lv.{profile.level}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-teal-700">
                    {profile.xp} XP
                  </span>
                </div>
                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#E5DDD0]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-teal-600 transition-all duration-500"
                    style={{ width: `${profile.currentLevelProgressPct}%` }}
                  />
                </div>
              </Link>

              {/* Avatar & Tên người chơi -> bấm mở Trang cá nhân `/profile/:userId` */}
              <Link
                to={`/profile/${user.id}`}
                title="Mở trang hồ sơ cá nhân của bạn"
                className={`flex items-center gap-2 rounded-xl border p-1 shadow-2xs transition md:py-1 md:pr-2.5 md:pl-1.5 ${
                  isMyProfileActive
                    ? 'border-amber-500 bg-amber-50/80 ring-1 ring-amber-400/40'
                    : 'border-[#E6DFD3] bg-white hover:border-amber-400 hover:bg-[#FFF9F0]'
                }`}
              >
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-lg object-cover ring-1 ring-amber-500/30"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500 to-teal-600 text-xs font-black text-white">
                    {initialLetter}
                  </div>
                )}
                <span className="hidden max-w-[115px] truncate text-xs font-bold text-stone-800 md:inline">
                  {profile.displayName}
                </span>
              </Link>

              <button
                type="button"
                onClick={() => void signOut()}
                title="Đăng xuất tài khoản"
                aria-label="Đăng xuất"
                className="flex min-h-[36px] items-center gap-1 rounded-xl border border-[#E6DFD3] bg-white px-2.5 py-2 text-xs font-semibold text-stone-600 shadow-2xs transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 active:scale-95"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Đăng xuất</span>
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
              className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-white px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-stone-800 shadow-xs transition hover:border-amber-400 hover:bg-[#FFF9F0] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <GoogleIcon />
              <span className="sm:hidden">Đăng nhập</span>
              <span className="hidden sm:inline">Đăng nhập Google</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
