import {
  AlertCircle,
  Box,
  Crown,
  Footprints,
  Grid3X3,
  Hash,
  Loader2,
  Medal,
  Play,
  RefreshCw,
  Sparkles,
  Swords,
  Timer,
  Trophy,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RubikRankPill, RubikRankProgressCard } from '../components/RubikRankBadge'
import { useAuth } from '../contexts/useAuth'
import { formatTimerMs } from '../lib/cube'
import type { CubeSize } from '../lib/cube'
import { getRubikRankInfo } from '../lib/rank'
import { SUDOKU_DIFFICULTIES, SUDOKU_DIFFICULTY_META } from '../lib/sudoku'
import type { SudokuDifficulty } from '../lib/sudoku'
import {
  fetchCaroRankLeaderboard,
  fetchRubikLeaderboard,
  fetchRubikRankLeaderboard,
  fetchSudokuLeaderboard,
  fetchTopXpLeaderboard,
  isSupabaseConfigured,
} from '../lib/supabase'
import type {
  CaroRankLeaderboardEntry,
  RubikLeaderboardEntry,
  RubikRankLeaderboardEntry,
  SudokuLeaderboardEntry,
  XpLeaderboardEntry,
} from '../lib/supabase'

type LeaderboardTab = 'rubik' | 'sudoku' | 'caro' | 'rank1v1' | 'xp'

const CUBE_SIZES: CubeSize[] = [2, 3, 4]

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-400 bg-amber-100 text-amber-700 shadow-2xs">
        <Crown className="h-4 w-4" />
      </div>
    )
  }
  if (rank === 2) {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-stone-300 bg-stone-200/80 text-stone-700">
        <Medal className="h-4 w-4" />
      </div>
    )
  }
  if (rank === 3) {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-orange-300 bg-orange-100 text-orange-700">
        <Medal className="h-4 w-4" />
      </div>
    )
  }
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] font-mono text-xs font-bold text-stone-600">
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
        className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-[#E6DFD3]"
      />
    )
  }
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-teal-600 text-xs font-black text-white">
      {initial}
    </div>
  )
}

export function LeaderboardPage() {
  const { user, profile } = useAuth()

  const [activeTab, setActiveTab] = useState<LeaderboardTab>('rubik')
  const [rubikMode, setRubikMode] = useState<CubeSize>(3)
  const [sudokuDiff, setSudokuDiff] = useState<SudokuDifficulty>('easy')
  const [rubikEntries, setRubikEntries] = useState<RubikLeaderboardEntry[]>([])
  const [sudokuEntries, setSudokuEntries] = useState<SudokuLeaderboardEntry[]>([])
  const [caroEntries, setCaroEntries] = useState<CaroRankLeaderboardEntry[]>([])
  const [rank1v1Entries, setRank1v1Entries] = useState<RubikRankLeaderboardEntry[]>([])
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
        } else if (activeTab === 'sudoku') {
          const rows = await fetchSudokuLeaderboard(sudokuDiff)
          if (!cancelled) setSudokuEntries(rows)
        } else if (activeTab === 'caro') {
          const rows = await fetchCaroRankLeaderboard()
          if (!cancelled) setCaroEntries(rows)
        } else if (activeTab === 'rank1v1') {
          const rows = await fetchRubikRankLeaderboard()
          if (!cancelled) setRank1v1Entries(rows)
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
  }, [activeTab, profile?.avatarUrl, profile?.displayName, reloadNonce, rubikMode, sudokuDiff])

  const handleRefresh = useCallback(() => {
    setReloadNonce((n) => n + 1)
  }, [])

  return (
    <div className="min-h-[calc(100dvh-64px)] w-full bg-[#FAF7F2] text-stone-800">
      <div className="mx-auto flex max-w-[1140px] flex-col gap-6 px-4 py-8 sm:px-6">
        {/* Tiêu đề & Thẻ tiến độ cá nhân */}
        <div className="flex flex-col justify-between gap-5 rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] p-6 shadow-sm lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-amber-700 uppercase">
              <Trophy className="h-4 w-4 text-amber-600" />
              <span>GamehubChildren • Top 20 Kỷ Lục</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-stone-800 sm:text-3xl">
              Bảng Xếp Hạng Đa Game
            </h1>
            <p className="max-w-xl text-xs text-stone-600 sm:text-sm">
              Vinh danh kỷ lục tốc độ Rubik 3D, bảng vàng Sudoku Trí Tuệ (không dùng gợi ý), kỳ thủ Cờ Caro Đấu Trí và Top Cao Thủ có tổng điểm XP cao nhất.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to="/games/rubik"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-amber-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Rubik 3D</span>
              </Link>
              <Link
                to="/games/sudoku"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-stone-800 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-stone-900"
              >
                <Hash className="h-3.5 w-3.5" />
                <span>Sudoku Trí Tuệ</span>
              </Link>
              <Link
                to="/games/caro"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-teal-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-teal-700"
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                <span>Cờ Caro</span>
              </Link>
            </div>
          </div>

          {user && profile && (
            <div className="w-full shrink-0 lg:w-[360px]">
              {activeTab === 'caro' ? (
                <RubikRankProgressCard
                  wins={profile.caroWins}
                  title="Rank Cờ Caro của bạn"
                  unitLabel="trận thắng Caro"
                  compact
                />
              ) : (
                <RubikRankProgressCard
                  wins={profile.rubikWins}
                  title="Rank Rubik Online của bạn"
                  unitLabel="trận thắng Rubik"
                  compact
                />
              )}
            </div>
          )}
        </div>

        {/* Thanh chuyển mục xem & Bộ lọc độ khó / kích thước */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid w-full grid-cols-2 gap-1.5 rounded-2xl border border-[#E6DFD3] bg-[#F5EFE6] p-1.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('rubik')}
              className={`flex min-h-[38px] min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold transition sm:px-3.5 ${
                activeTab === 'rubik'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-stone-600 hover:bg-white/80 hover:text-stone-800'
              }`}
            >
              <Box className="h-4 w-4 shrink-0" />
              <span className="truncate">Rubik 3D</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('sudoku')}
              className={`flex min-h-[38px] min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold transition sm:px-3.5 ${
                activeTab === 'sudoku'
                  ? 'bg-stone-800 text-white shadow-xs'
                  : 'text-stone-600 hover:bg-white/80 hover:text-stone-800'
              }`}
            >
              <Hash className="h-4 w-4 shrink-0" />
              <span className="truncate">Sudoku Trí Tuệ</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('caro')}
              className={`flex min-h-[38px] min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold transition sm:px-3.5 ${
                activeTab === 'caro'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-stone-600 hover:bg-white/80 hover:text-stone-800'
              }`}
            >
              <Grid3X3 className="h-4 w-4 shrink-0" />
              <span className="truncate">Cờ Caro</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('rank1v1')}
              className={`flex min-h-[38px] min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold transition sm:px-3.5 ${
                activeTab === 'rank1v1'
                  ? 'bg-gradient-to-r from-amber-600 to-teal-600 text-white shadow-xs'
                  : 'text-stone-600 hover:bg-white/80 hover:text-stone-800'
              }`}
            >
              <Swords className="h-4 w-4 shrink-0" />
              <span className="truncate">Rank Rubik 1v1</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('xp')}
              className={`col-span-2 flex min-h-[38px] min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold transition sm:col-span-1 sm:px-3.5 ${
                activeTab === 'xp'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'text-stone-600 hover:bg-white/80 hover:text-stone-800'
              }`}
            >
              <Crown className="h-4 w-4 shrink-0" />
              <span className="truncate">Top XP</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'rubik' && (
              <div className="flex items-center gap-1 rounded-2xl border border-[#E6DFD3] bg-[#F5EFE6] p-1.5">
                {CUBE_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setRubikMode(sz)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                      rubikMode === sz
                        ? 'bg-white text-amber-700 shadow-2xs ring-1 ring-amber-500/35'
                        : 'text-stone-600 hover:text-stone-800'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'sudoku' && (
              <div className="flex items-center gap-1 rounded-2xl border border-[#E6DFD3] bg-[#F5EFE6] p-1.5">
                {SUDOKU_DIFFICULTIES.map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setSudokuDiff(diff)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                      sudokuDiff === diff
                        ? 'bg-white text-amber-800 shadow-2xs ring-1 ring-amber-500/35'
                        : 'text-stone-600 hover:text-stone-800'
                    }`}
                  >
                    {SUDOKU_DIFFICULTY_META[diff].label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleRefresh}
              title="Làm mới bảng xếp hạng"
              className="flex items-center gap-1.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] px-3.5 py-2.5 text-xs font-semibold text-stone-700 shadow-2xs transition hover:border-amber-400 hover:text-amber-700 active:scale-95"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-amber-600' : ''}`} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
          </div>
        </div>

        {/* Nội dung danh sách xếp hạng */}
        {!isSupabaseConfigured ? (
          <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
            <span>
              Chưa tìm thấy cấu hình kết nối Supabase (<code>VITE_SUPABASE_URL</code> /{' '}
              <code>VITE_SUPABASE_ANON_KEY</code>). Hãy kiểm tra file <code>.env.local</code> và khởi động lại server.
            </span>
          </div>
        ) : isLoading ? (
          <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] shadow-xs">
            <Loader2 className="h-7 w-7 animate-spin text-amber-600" />
            <span className="text-xs font-medium text-stone-500">
              Đang tải dữ liệu xếp hạng trực tuyến...
            </span>
          </div>
        ) : activeTab === 'rubik' ? (
          rubikEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] px-6 py-16 text-center shadow-xs">
              <Trophy className="h-10 w-10 text-amber-500/70" />
              <div className="text-base font-bold text-stone-800">
                Chưa có kỷ lục nào ở hạng mục Rubik {rubikMode}×{rubikMode}
              </div>
              <p className="max-w-md text-xs text-stone-600">
                Hãy là người đầu tiên đăng nhập Google, hoàn thành một lượt giải Freeplay {rubikMode}×
                {rubikMode} và nhận phần thưởng Kỷ lục Server (+250 XP)!
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] shadow-sm">
              <div className="grid grid-cols-12 items-center border-b border-[#E6DFD3] bg-[#F5EFE6] px-4 py-3 text-[11px] font-bold tracking-wider text-stone-600 uppercase sm:px-6">
                <div className="col-span-2 sm:col-span-1">Hạng</div>
                <div className="col-span-6 sm:col-span-6">Người chơi</div>
                <div className="col-span-4 text-right sm:col-span-3">Thời gian</div>
                <div className="hidden text-right sm:col-span-2 sm:block">Số bước</div>
              </div>

              <div className="divide-y divide-[#EFE8DC]">
                {rubikEntries.map((entry, idx) => {
                  const rank = idx + 1
                  const isMe = Boolean(user && entry.userId === user.id)

                  return (
                    <Link
                      key={entry.id}
                      to={`/profile/${entry.userId}`}
                      title={`Xem trang hồ sơ của ${entry.displayName}`}
                      className={`group grid grid-cols-12 items-center px-4 py-3.5 transition sm:px-6 ${
                        isMe
                          ? 'bg-amber-50/90 ring-1 ring-inset ring-amber-400/60 hover:bg-amber-100/70'
                          : rank === 1
                            ? 'bg-[#FDF8EE] hover:bg-[#FAF3E4]'
                            : 'hover:bg-[#FAF6EE]'
                      }`}
                    >
                      <div className="col-span-2 sm:col-span-1">
                        <RankBadge rank={rank} />
                      </div>

                      <div className="col-span-6 flex min-w-0 items-center gap-3 pr-2 sm:col-span-6">
                        <PlayerAvatar name={entry.displayName} avatarUrl={entry.avatarUrl} />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`truncate text-xs font-bold transition group-hover:text-amber-700 sm:text-sm ${
                                isMe ? 'text-amber-900' : 'text-stone-800'
                              }`}
                            >
                              {entry.displayName}
                            </span>
                            <RubikRankPill wins={entry.rubikWins} size="xs" />
                            {isMe && (
                              <span className="shrink-0 rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-black text-white">
                                BẠN
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-stone-500">
                            <span className="font-bold text-amber-700">Lv.{entry.level}</span>
                            <span>• {entry.rubikWins} thắng 1v1</span>
                            {entry.moveCount !== null && (
                              <span className="sm:hidden">• {entry.moveCount} bước</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="col-span-4 flex items-center justify-end gap-1 font-mono text-xs font-black whitespace-nowrap text-teal-700 sm:col-span-3 sm:gap-1.5 sm:text-base">
                        <Timer className="hidden h-3.5 w-3.5 shrink-0 text-teal-600 min-[390px]:inline" />
                        <span>{formatTimerMs(entry.timeMs)}</span>
                      </div>

                      <div className="hidden items-center justify-end gap-1 font-mono text-xs font-semibold text-stone-600 sm:col-span-2 sm:flex">
                        {entry.moveCount !== null ? (
                          <>
                            <Footprints className="h-3.5 w-3.5 text-stone-400" />
                            <span>{entry.moveCount} bước</span>
                          </>
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </div>
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        ) : activeTab === 'sudoku' ? (
          sudokuEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] px-6 py-16 text-center shadow-xs">
              <Hash className="h-10 w-10 text-amber-500/70" />
              <div className="text-base font-bold text-stone-800">
                Chưa có kỷ lục nào ở hạng mục Sudoku ({SUDOKU_DIFFICULTY_META[sudokuDiff].label})
              </div>
              <p className="max-w-md text-xs text-stone-600">
                Hoàn thành bảng Sudoku cấp độ <strong>{SUDOKU_DIFFICULTY_META[sudokuDiff].label}</strong> mà không dùng gợi ý (<code>hints_used = 0</code>) để lập Kỷ lục Server đầu tiên (+250 XP)!
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] shadow-sm">
              <div className="grid grid-cols-12 items-center border-b border-[#E6DFD3] bg-[#F5EFE6] px-4 py-3 text-[11px] font-bold tracking-wider text-stone-600 uppercase sm:px-6">
                <div className="col-span-2 sm:col-span-1">Hạng</div>
                <div className="col-span-6 sm:col-span-6">Người chơi</div>
                <div className="col-span-4 text-right sm:col-span-3">Thời gian (0 gợi ý)</div>
                <div className="hidden text-right sm:col-span-2 sm:block">Tổng đã giải</div>
              </div>

              <div className="divide-y divide-[#EFE8DC]">
                {sudokuEntries.map((entry, idx) => {
                  const rank = idx + 1
                  const isMe = Boolean(user && entry.userId === user.id)

                  return (
                    <Link
                      key={entry.id}
                      to={`/profile/${entry.userId}`}
                      title={`Xem trang hồ sơ của ${entry.displayName}`}
                      className={`group grid grid-cols-12 items-center px-4 py-3.5 transition sm:px-6 ${
                        isMe
                          ? 'bg-amber-50/90 ring-1 ring-inset ring-amber-400/60 hover:bg-amber-100/70'
                          : rank === 1
                            ? 'bg-[#FDF8EE] hover:bg-[#FAF3E4]'
                            : 'hover:bg-[#FAF6EE]'
                      }`}
                    >
                      <div className="col-span-2 sm:col-span-1">
                        <RankBadge rank={rank} />
                      </div>

                      <div className="col-span-6 flex min-w-0 items-center gap-3 pr-2 sm:col-span-6">
                        <PlayerAvatar name={entry.displayName} avatarUrl={entry.avatarUrl} />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`truncate text-xs font-bold transition group-hover:text-amber-700 sm:text-sm ${
                                isMe ? 'text-amber-900' : 'text-stone-800'
                              }`}
                            >
                              {entry.displayName}
                            </span>
                            {isMe && (
                              <span className="shrink-0 rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-black text-white">
                                BẠN
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-stone-500">
                            <span className="font-bold text-amber-700">Lv.{entry.level}</span>
                            <span>• Độ khó: {SUDOKU_DIFFICULTY_META[entry.difficulty].label}</span>
                          </div>
                        </div>
                      </div>

                      <div className="col-span-4 flex items-center justify-end gap-1 font-mono text-xs font-black whitespace-nowrap text-teal-700 sm:col-span-3 sm:gap-1.5 sm:text-base">
                        <Timer className="hidden h-3.5 w-3.5 shrink-0 text-teal-600 min-[390px]:inline" />
                        <span>{formatTimerMs(entry.timeMs)}</span>
                      </div>

                      <div className="hidden items-center justify-end gap-1 font-mono text-xs font-semibold text-stone-600 sm:col-span-2 sm:flex">
                        <Hash className="h-3.5 w-3.5 text-stone-400" />
                        <span>{entry.sudokuSolved} ván</span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        ) : activeTab === 'caro' ? (
          caroEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] px-6 py-16 text-center shadow-xs">
              <Grid3X3 className="h-10 w-10 text-teal-600/70" />
              <div className="text-base font-bold text-stone-800">
                Chưa có dữ liệu bảng xếp hạng Cờ Caro Đấu Trí
              </div>
              <p className="max-w-md text-xs text-stone-600">
                Hãy vào chế độ Đấu Online (1v1) trong Cờ Caro Đấu Trí để giành những trận thắng BO3 đầu tiên và thăng hạng Rank!
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] shadow-sm">
              <div className="grid grid-cols-12 items-center border-b border-[#E6DFD3] bg-[#F5EFE6] px-4 py-3 text-[11px] font-bold tracking-wider text-stone-600 uppercase sm:px-6">
                <div className="col-span-2 sm:col-span-1">Hạng</div>
                <div className="col-span-6 sm:col-span-5">Kỳ thủ &amp; Rank Caro</div>
                <div className="hidden sm:col-span-4 sm:block">Tiến độ lên Rank kế tiếp</div>
                <div className="col-span-4 text-right sm:col-span-2">Trận thắng</div>
              </div>

              <div className="divide-y divide-[#EFE8DC]">
                {caroEntries.map((entry, idx) => {
                  const rank = idx + 1
                  const isMe = Boolean(user && entry.userId === user.id)
                  const cInfo = getRubikRankInfo(entry.caroWins)

                  return (
                    <Link
                      key={entry.userId}
                      to={`/profile/${entry.userId}`}
                      title={`Xem trang hồ sơ của ${entry.displayName}`}
                      className={`group grid grid-cols-12 items-center px-4 py-3.5 transition sm:px-6 ${
                        isMe
                          ? 'bg-teal-50/85 ring-1 ring-inset ring-teal-400/60 hover:bg-teal-100/70'
                          : rank === 1
                            ? 'bg-[#FDF8EE] hover:bg-[#FAF3E4]'
                            : 'hover:bg-[#FAF6EE]'
                      }`}
                    >
                      <div className="col-span-2 sm:col-span-1">
                        <RankBadge rank={rank} />
                      </div>

                      <div className="col-span-6 flex min-w-0 items-center gap-3 pr-2 sm:col-span-5">
                        <PlayerAvatar name={entry.displayName} avatarUrl={entry.avatarUrl} />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`truncate text-xs font-bold transition group-hover:text-teal-700 sm:text-sm ${
                                isMe ? 'text-teal-950' : 'text-stone-800'
                              }`}
                            >
                              {entry.displayName}
                            </span>
                            {isMe && (
                              <span className="shrink-0 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-black text-white">
                                BẠN
                              </span>
                            )}
                          </div>
                          <RubikRankPill wins={entry.caroWins} size="xs" />
                        </div>
                      </div>

                      <div className="hidden flex-col gap-1 pr-4 sm:col-span-4 sm:flex">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE2D3]">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${cInfo.barGradientClass}`}
                            style={{ width: `${cInfo.progressPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-medium text-stone-500">
                          {cInfo.isMaxRank
                            ? 'Đạt bậc Tuyển thủ tối đa (40+ thắng)'
                            : `Còn ${cInfo.winsNeededForNext} trận lên ${cInfo.nextRankName} (${cInfo.progressPct}%)`}
                        </span>
                      </div>

                      <div className="col-span-4 text-right font-mono text-xs font-black whitespace-nowrap text-teal-700 sm:col-span-2 sm:text-base">
                        {entry.caroWins} thắng
                      </div>
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        ) : activeTab === 'rank1v1' ? (
          rank1v1Entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] px-6 py-16 text-center shadow-xs">
              <Swords className="h-10 w-10 text-amber-500/70" />
              <div className="text-base font-bold text-stone-800">
                Chưa có dữ liệu bảng xếp hạng Đấu Online 1v1 Rubik
              </div>
              <p className="max-w-md text-xs text-stone-600">
                Hãy vào chế độ Đấu Online (1v1) trong Rubik 3D Master để giành những trận thắng đầu tiên!
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] shadow-sm">
              <div className="grid grid-cols-12 items-center border-b border-[#E6DFD3] bg-[#F5EFE6] px-4 py-3 text-[11px] font-bold tracking-wider text-stone-600 uppercase sm:px-6">
                <div className="col-span-2 sm:col-span-1">Hạng</div>
                <div className="col-span-6 sm:col-span-5">Tuyển thủ &amp; Cấp bậc</div>
                <div className="hidden sm:col-span-4 sm:block">Tiến độ lên Rank kế tiếp</div>
                <div className="col-span-4 text-right sm:col-span-2">Trận thắng</div>
              </div>

              <div className="divide-y divide-[#EFE8DC]">
                {rank1v1Entries.map((entry, idx) => {
                  const rank = idx + 1
                  const isMe = Boolean(user && entry.userId === user.id)
                  const rInfo = getRubikRankInfo(entry.rubikWins)

                  return (
                    <Link
                      key={entry.userId}
                      to={`/profile/${entry.userId}`}
                      title={`Xem trang hồ sơ của ${entry.displayName}`}
                      className={`group grid grid-cols-12 items-center px-4 py-3.5 transition sm:px-6 ${
                        isMe
                          ? 'bg-amber-50/90 ring-1 ring-inset ring-amber-400/60 hover:bg-amber-100/70'
                          : rank === 1
                            ? 'bg-[#FDF8EE] hover:bg-[#FAF3E4]'
                            : 'hover:bg-[#FAF6EE]'
                      }`}
                    >
                      <div className="col-span-2 sm:col-span-1">
                        <RankBadge rank={rank} />
                      </div>

                      <div className="col-span-6 flex min-w-0 items-center gap-3 pr-2 sm:col-span-5">
                        <PlayerAvatar name={entry.displayName} avatarUrl={entry.avatarUrl} />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`truncate text-xs font-bold transition group-hover:text-amber-700 sm:text-sm ${
                                isMe ? 'text-amber-900' : 'text-stone-800'
                              }`}
                            >
                              {entry.displayName}
                            </span>
                            {isMe && (
                              <span className="shrink-0 rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-black text-white">
                                BẠN
                              </span>
                            )}
                          </div>
                          <RubikRankPill wins={entry.rubikWins} size="xs" />
                        </div>
                      </div>

                      <div className="hidden flex-col gap-1 pr-4 sm:col-span-4 sm:flex">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE2D3]">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${rInfo.barGradientClass}`}
                            style={{ width: `${rInfo.progressPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-medium text-stone-500">
                          {rInfo.isMaxRank
                            ? 'Đạt bậc Tuyển thủ tối đa (40+ thắng)'
                            : `Còn ${rInfo.winsNeededForNext} trận lên ${rInfo.nextRankName} (${rInfo.progressPct}%)`}
                        </span>
                      </div>

                      <div className="col-span-4 text-right font-mono text-xs font-black whitespace-nowrap text-amber-700 sm:col-span-2 sm:text-base">
                        {entry.rubikWins} thắng
                      </div>
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        ) : xpEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] px-6 py-16 text-center shadow-xs">
            <Crown className="h-10 w-10 text-amber-500/70" />
            <div className="text-base font-bold text-stone-800">
              Chưa có dữ liệu bảng xếp hạng XP
            </div>
            <p className="max-w-md text-xs text-stone-600">
              Đăng nhập Google và hoàn thành các màn chơi để bắt đầu tích lũy điểm kinh nghiệm XP!
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] shadow-sm">
            <div className="grid grid-cols-12 items-center border-b border-[#E6DFD3] bg-[#F5EFE6] px-4 py-3 text-[11px] font-bold tracking-wider text-stone-600 uppercase sm:px-6">
              <div className="col-span-2 sm:col-span-1">Hạng</div>
              <div className="col-span-6 sm:col-span-6">Người chơi</div>
              <div className="col-span-2 text-center sm:col-span-2">Cấp độ</div>
              <div className="col-span-2 text-right sm:col-span-3">Tổng XP</div>
            </div>

            <div className="divide-y divide-[#EFE8DC]">
              {xpEntries.map((entry, idx) => {
                const rank = idx + 1
                const isMe = Boolean(user && entry.userId === user.id)

                return (
                  <Link
                    key={entry.userId}
                    to={`/profile/${entry.userId}`}
                    title={`Xem trang hồ sơ của ${entry.displayName}`}
                    className={`group grid grid-cols-12 items-center px-4 py-3.5 transition sm:px-6 ${
                      isMe
                        ? 'bg-amber-50/90 ring-1 ring-inset ring-amber-400/60 hover:bg-amber-100/70'
                        : rank === 1
                          ? 'bg-[#FDF8EE] hover:bg-[#FAF3E4]'
                          : 'hover:bg-[#FAF6EE]'
                    }`}
                  >
                    <div className="col-span-2 sm:col-span-1">
                      <RankBadge rank={rank} />
                    </div>

                    <div className="col-span-6 flex min-w-0 items-center gap-3 pr-2 sm:col-span-6">
                      <PlayerAvatar name={entry.displayName} avatarUrl={entry.avatarUrl} />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`truncate text-xs font-bold transition group-hover:text-amber-700 sm:text-sm ${
                              isMe ? 'text-amber-900' : 'text-stone-800'
                            }`}
                          >
                            {entry.displayName}
                          </span>
                          <RubikRankPill wins={entry.rubikWins} gamePrefix="Rubik" size="xs" />
                          <RubikRankPill wins={entry.caroWins} gamePrefix="Caro" size="xs" />
                          {isMe && (
                            <span className="shrink-0 rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-black text-white">
                              BẠN
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          Rubik: {entry.rubikWins} thắng • Caro: {entry.caroWins} thắng • Sudoku: {entry.sudokuSolved} ván
                        </div>
                      </div>
                    </div>

                    <div className="col-span-2 flex justify-center sm:col-span-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-extrabold text-amber-800">
                        <Sparkles className="h-3 w-3 text-amber-600" />
                        Lv.{entry.level}
                      </span>
                    </div>

                    <div className="col-span-2 text-right font-mono text-xs font-black whitespace-nowrap text-teal-700 sm:col-span-3 sm:text-base">
                      {entry.xp.toLocaleString('vi-VN')} XP
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
