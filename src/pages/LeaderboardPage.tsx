import {
  AlertCircle,
  Box,
  Crown,
  Footprints,
  Loader2,
  Medal,
  Play,
  RefreshCw,
  Sparkles,
  Timer,
  Trophy,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/useAuth'
import { formatTimerMs } from '../lib/cube'
import type { CubeSize } from '../lib/cube'
import {
  fetchRubikLeaderboard,
  fetchTopXpLeaderboard,
  isSupabaseConfigured,
} from '../lib/supabase'
import type { RubikLeaderboardEntry, XpLeaderboardEntry } from '../lib/supabase'

type LeaderboardTab = 'rubik' | 'xp'

const CUBE_SIZES: CubeSize[] = [2, 3, 4]

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-400/60 bg-amber-500/20 text-amber-300 shadow-sm shadow-amber-500/30">
        <Crown className="h-4 w-4" />
      </div>
    )
  }
  if (rank === 2) {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-300/50 bg-slate-400/20 text-slate-200">
        <Medal className="h-4 w-4" />
      </div>
    )
  }
  if (rank === 3) {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-orange-400/50 bg-orange-500/20 text-orange-300">
        <Medal className="h-4 w-4" />
      </div>
    )
  }
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 font-mono text-xs font-bold text-slate-400">
      #{rank}
    </div>
  )
}

function PlayerAvatar({
  name,
  avatarUrl,
}: {
  name: string
  avatarUrl: string | null
}) {
  const initial = (name || 'U').trim().charAt(0).toUpperCase()
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-white/15"
      />
    )
  }
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-xs font-black text-white">
      {initial}
    </div>
  )
}

export function LeaderboardPage() {
  const { user } = useAuth()

  const [activeTab, setActiveTab] = useState<LeaderboardTab>('rubik')
  const [rubikMode, setRubikMode] = useState<CubeSize>(3)
  const [rubikEntries, setRubikEntries] = useState<RubikLeaderboardEntry[]>([])
  const [xpEntries, setXpEntries] = useState<XpLeaderboardEntry[]>([])
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured)
  const [reloadNonce, setReloadNonce] = useState(0)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return
    }

    let cancelled = false
    const run = async () => {
      await Promise.resolve()
      if (!cancelled) setIsLoading(true)
      try {
        if (activeTab === 'rubik') {
          const rows = await fetchRubikLeaderboard(rubikMode)
          if (!cancelled) setRubikEntries(rows)
        } else {
          const rows = await fetchTopXpLeaderboard()
          if (!cancelled) setXpEntries(rows)
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [activeTab, reloadNonce, rubikMode])

  const handleRefresh = useCallback(() => {
    setReloadNonce((n) => n + 1)
  }, [])

  return (
    <div className="min-h-[calc(100dvh-64px)] w-full bg-slate-950 text-slate-100">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-6 px-4 py-8 sm:px-6">
        {/* Tiêu đề & Chọn hạng mục bảng xếp hạng */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-800/90 bg-slate-900/60 p-6 backdrop-blur-md sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-amber-400 uppercase">
              <Trophy className="h-4 w-4" />
              <span>Hall of Fame • Top 20 Server</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
              Bảng Xếp Hạng Đa Game
            </h1>
            <p className="text-xs text-slate-400 sm:text-sm">
              Vinh danh những kỷ lục gia tốc độ Rubik 3D và Top Cao Thủ có tổng điểm XP cao nhất máy chủ
            </p>
          </div>

          <Link
            to="/games/rubik"
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-cyan-500/20 transition hover:from-cyan-400 hover:to-blue-500 sm:self-auto sm:text-sm"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Vào phá kỷ lục ngay</span>
          </Link>
        </div>

        {/* Thanh chuyển mục xem & Bộ lọc */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('rubik')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
                activeTab === 'rubik'
                  ? 'bg-cyan-500 text-slate-950 shadow-sm shadow-cyan-500/30'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Box className="h-4 w-4 shrink-0" />
              <span>Rubik 3D</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('xp')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
                activeTab === 'xp'
                  ? 'bg-amber-400 text-slate-950 shadow-sm shadow-amber-400/30'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Crown className="h-4 w-4 shrink-0" />
              <span>Top Cao Thủ Server (Tổng XP)</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Bộ lọc 2x2 | 3x3 | 4x4 khi đang chọn mục Rubik 3D */}
            {activeTab === 'rubik' && (
              <div className="flex items-center gap-1 rounded-2xl border border-slate-800 bg-slate-900/80 p-1.5">
                {CUBE_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setRubikMode(sz)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                      rubikMode === sz
                        ? 'bg-slate-800 text-cyan-300 ring-1 ring-cyan-500/50'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleRefresh}
              title="Làm mới bảng xếp hạng"
              className="flex items-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/80 px-3.5 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300 active:scale-95"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
          </div>
        </div>

        {/* Nội dung danh sách xếp hạng */}
        {!isSupabaseConfigured ? (
          <div className="flex items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 text-sm text-amber-200">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-400" />
            <span>
              Chưa tìm thấy cấu hình kết nối Supabase (<code>VITE_SUPABASE_URL</code> /{' '}
              <code>VITE_SUPABASE_ANON_KEY</code>). Hãy kiểm tra file <code>.env.local</code> và khởi động lại server.
            </span>
          </div>
        ) : isLoading ? (
          <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-3xl border border-slate-800/80 bg-slate-900/40">
            <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
            <span className="text-xs font-medium text-slate-400">
              Đang tải dữ liệu xếp hạng trực tuyến...
            </span>
          </div>
        ) : activeTab === 'rubik' ? (
          rubikEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-slate-800/80 bg-slate-900/40 px-6 py-16 text-center">
              <Trophy className="h-10 w-10 text-slate-600" />
              <div className="text-base font-bold text-slate-200">
                Chưa có kỷ lục nào ở hạng mục Rubik {rubikMode}×{rubikMode}
              </div>
              <p className="max-w-md text-xs text-slate-400">
                Hãy là người đầu tiên đăng nhập Google, hoàn thành một lượt giải Freeplay {rubikMode}×
                {rubikMode} và chiếm trọn phần thưởng Kỷ lục Server (+250 XP)!
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-slate-800/90 bg-slate-900/55 shadow-2xl">
              <div className="grid grid-cols-12 items-center border-b border-slate-800/90 bg-slate-950/75 px-4 py-3 text-[11px] font-bold tracking-wider text-slate-400 uppercase sm:px-6">
                <div className="col-span-2 sm:col-span-1">Hạng</div>
                <div className="col-span-6 sm:col-span-6">Người chơi</div>
                <div className="col-span-4 text-right sm:col-span-3">Thời gian</div>
                <div className="hidden text-right sm:col-span-2 sm:block">Số bước</div>
              </div>

              <div className="divide-y divide-slate-800/70">
                {rubikEntries.map((entry, idx) => {
                  const rank = idx + 1
                  const isMe = Boolean(user && entry.userId === user.id)

                  return (
                    <div
                      key={entry.id}
                      className={`grid grid-cols-12 items-center px-4 py-3.5 transition sm:px-6 ${
                        isMe
                          ? 'bg-cyan-500/12 ring-1 ring-inset ring-cyan-400/50'
                          : rank === 1
                            ? 'bg-amber-500/5 hover:bg-slate-800/40'
                            : 'hover:bg-slate-800/35'
                      }`}
                    >
                      <div className="col-span-2 sm:col-span-1">
                        <RankBadge rank={rank} />
                      </div>

                      <div className="col-span-6 flex min-w-0 items-center gap-3 pr-2 sm:col-span-6">
                        <PlayerAvatar name={entry.displayName} avatarUrl={entry.avatarUrl} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`truncate text-xs font-bold sm:text-sm ${
                                isMe ? 'text-cyan-200' : 'text-slate-100'
                              }`}
                            >
                              {entry.displayName}
                            </span>
                            {isMe && (
                              <span className="shrink-0 rounded-full bg-cyan-500 px-2 py-0.5 text-[10px] font-black text-slate-950">
                                BẠN
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <span className="font-semibold text-amber-300/90">
                              Lv.{entry.level}
                            </span>
                            {entry.moveCount !== null && (
                              <span className="sm:hidden">• {entry.moveCount} bước</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="col-span-4 flex items-center justify-end gap-1.5 font-mono text-sm font-black text-emerald-300 sm:col-span-3 sm:text-base">
                        <Timer className="h-3.5 w-3.5 shrink-0 text-emerald-400/80" />
                        <span>{formatTimerMs(entry.timeMs)}</span>
                      </div>

                      <div className="hidden items-center justify-end gap-1 font-mono text-xs font-semibold text-slate-300 sm:col-span-2 sm:flex">
                        {entry.moveCount !== null ? (
                          <>
                            <Footprints className="h-3.5 w-3.5 text-slate-500" />
                            <span>{entry.moveCount} bước</span>
                          </>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        ) : xpEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-slate-800/80 bg-slate-900/40 px-6 py-16 text-center">
            <Crown className="h-10 w-10 text-slate-600" />
            <div className="text-base font-bold text-slate-200">
              Chưa có dữ liệu bảng xếp hạng XP
            </div>
            <p className="max-w-md text-xs text-slate-400">
              Đăng nhập Google và hoàn thành các màn chơi để bắt đầu tích lũy điểm kinh nghiệm XP!
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-3xl border border-slate-800/90 bg-slate-900/55 shadow-2xl">
            <div className="grid grid-cols-12 items-center border-b border-slate-800/90 bg-slate-950/75 px-4 py-3 text-[11px] font-bold tracking-wider text-slate-400 uppercase sm:px-6">
              <div className="col-span-2 sm:col-span-1">Hạng</div>
              <div className="col-span-6 sm:col-span-6">Cao thủ</div>
              <div className="col-span-2 text-center sm:col-span-2">Cấp độ</div>
              <div className="col-span-2 text-right sm:col-span-3">Tổng XP</div>
            </div>

            <div className="divide-y divide-slate-800/70">
              {xpEntries.map((entry, idx) => {
                const rank = idx + 1
                const isMe = Boolean(user && entry.userId === user.id)

                return (
                  <div
                    key={entry.userId}
                    className={`grid grid-cols-12 items-center px-4 py-3.5 transition sm:px-6 ${
                      isMe
                        ? 'bg-cyan-500/12 ring-1 ring-inset ring-cyan-400/50'
                        : rank === 1
                          ? 'bg-amber-500/5 hover:bg-slate-800/40'
                          : 'hover:bg-slate-800/35'
                    }`}
                  >
                    <div className="col-span-2 sm:col-span-1">
                      <RankBadge rank={rank} />
                    </div>

                    <div className="col-span-6 flex min-w-0 items-center gap-3 pr-2 sm:col-span-6">
                      <PlayerAvatar name={entry.displayName} avatarUrl={entry.avatarUrl} />
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`truncate text-xs font-bold sm:text-sm ${
                            isMe ? 'text-cyan-200' : 'text-slate-100'
                          }`}
                        >
                          {entry.displayName}
                        </span>
                        {isMe && (
                          <span className="shrink-0 rounded-full bg-cyan-500 px-2 py-0.5 text-[10px] font-black text-slate-950">
                            BẠN
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="col-span-2 flex justify-center sm:col-span-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-extrabold text-amber-300">
                        <Sparkles className="h-3 w-3" />
                        Lv.{entry.level}
                      </span>
                    </div>

                    <div className="col-span-2 text-right font-mono text-sm font-black text-cyan-300 sm:col-span-3 sm:text-base">
                      {entry.xp.toLocaleString('vi-VN')} XP
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
