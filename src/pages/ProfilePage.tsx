import {
  ArrowLeft,
  Award,
  Box,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Footprints,
  Hash,
  Loader2,
  Lock,
  Pencil,
  Play,
  Rocket,
  Sparkles,
  Star,
  Timer,
  Trophy,
  UserX,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { EditProfileModal } from '../components/EditProfileModal'
import { FriendActionButton } from '../components/FriendActionButton'
import { RubikRankPill, RubikRankProgressCard } from '../components/RubikRankBadge'
import { useAuth } from '../contexts/useAuth'
import { useSocial } from '../contexts/useSocial'
import { formatTimerMs } from '../lib/cube'
import type { CubeSize } from '../lib/cube'
import { SUDOKU_DIFFICULTIES, SUDOKU_DIFFICULTY_META } from '../lib/sudoku'
import { fetchFullUserProfileBundle, isSupabaseConfigured } from '../lib/supabase'
import type {
  FullUserProfileBundle,
  PlayerAchievementItem,
  PlayerProfile,
} from '../lib/supabase'

const CUBE_SIZES: CubeSize[] = [2, 3, 4]

function formatJoinDateVi(iso: string | null): string {
  if (!iso) return 'Thành viên GamehubChildren'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Thành viên GamehubChildren'
  return `Tham gia ngày ${d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })}`
}

function formatMatchDateTimeVi(iso: string): string {
  if (!iso) return 'Gần đây'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Gần đây'
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function AchievementIcon({ iconKey, unlocked }: { iconKey: PlayerAchievementItem['iconKey']; unlocked: boolean }) {
  const cls = 'h-5 w-5'
  if (iconKey === 'rocket') return <Rocket className={cls} />
  if (iconKey === 'cube2' || iconKey === 'cube3' || iconKey === 'cube4') {
    return <Box className={cls} />
  }
  if (iconKey === 'flame') return <Flame className={cls} />
  if (iconKey === 'crown') return <Crown className={cls} />
  if (iconKey === 'star') return <Star className={cls} />
  return <Trophy className={unlocked ? cls : `${cls} opacity-75`} />
}

/**
 * Route `/profile`: tự động chuyển hướng tới `/profile/<id_cua_toi>` nếu đã đăng nhập
 */
export function MyProfileRedirect() {
  const { user, isLoading, signInWithGoogle, isConfigured } = useAuth()

  if (isLoading) {
    return (
      <div className="flex min-h-[calc(100dvh-64px)] items-center justify-center bg-[#FAF7F2]">
        <Loader2 className="h-7 w-7 animate-spin text-amber-600" />
      </div>
    )
  }

  if (user) {
    return <Navigate to={`/profile/${user.id}`} replace />
  }

  return (
    <div className="flex min-h-[calc(100dvh-64px)] items-center justify-center bg-[#FAF7F2] px-4">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] p-8 text-center shadow-sm">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
          <Award className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-black text-stone-800">Trang Hồ Sơ Cá Nhân</h1>
        <p className="text-xs leading-relaxed text-stone-600 sm:text-sm">
          Hãy đăng nhập bằng tài khoản Google để xem hồ sơ cấp độ, thứ hạng Server, bộ sưu tập huy hiệu thành tích và lịch sử đấu của bạn!
        </p>
        <button
          type="button"
          disabled={!isConfigured}
          onClick={() => void signInWithGoogle()}
          className="mt-1 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-2xl bg-amber-600 px-6 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-amber-700 disabled:opacity-50"
        >
          <span>Đăng nhập Google ngay</span>
        </button>
      </div>
    </div>
  )
}

export function ProfilePage() {
  const { userId } = useParams<{ userId: string }>()
  const { user, profile: authProfile, setProfileImmediate, refreshProfile } = useAuth()
  const { refreshSocialData } = useSocial()

  const [bundle, setBundle] = useState<FullUserProfileBundle | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false)
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null)
  const noticeTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      await Promise.resolve()
      if (!cancelled) setIsLoading(true)
      try {
        if (!userId) {
          if (!cancelled) setBundle(null)
          return
        }
        const data = await fetchFullUserProfileBundle(userId, user)
        if (!cancelled) setBundle(data)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [user, userId])

  if (isLoading) {
    return (
      <div className="flex min-h-[calc(100dvh-64px)] flex-col items-center justify-center gap-3 bg-[#FAF7F2] text-stone-700">
        <Loader2 className="h-8 w-8 animate-spin text-amber-600" />
        <span className="text-xs font-semibold text-stone-500">
          Đang tải hồ sơ &amp; thành tích người chơi...
        </span>
      </div>
    )
  }

  if (!bundle) {
    return (
      <div className="flex min-h-[calc(100dvh-64px)] items-center justify-center bg-[#FAF7F2] px-4">
        <div className="flex max-w-md flex-col items-center gap-4 rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] p-8 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-500">
            <UserX className="h-7 w-7" />
          </div>
          <h1 className="text-lg font-black text-stone-800">
            {isSupabaseConfigured
              ? 'Không tìm thấy hồ sơ người chơi'
              : 'Chưa kết nối cơ sở dữ liệu Supabase'}
          </h1>
          <p className="text-xs text-stone-600 sm:text-sm">
            Người chơi này chưa có dữ liệu trên hệ thống hoặc đường dẫn hồ sơ không tồn tại.
          </p>
          <Link
            to="/leaderboard"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white transition hover:bg-amber-700 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại Bảng xếp hạng</span>
          </Link>
        </div>
      </div>
    )
  }

  const {
    profile: rawBundleProfile,
    xpRank,
    totalServerPlayers,
    rubikRankings,
    sudokuRankings,
    sudokuSolvedCount,
    achievements,
    recentMatches,
    totalGamesPlayed,
  } = bundle
  const isOwnProfile = Boolean(user && user.id === rawBundleProfile.id)
  const profile =
    isOwnProfile && authProfile && authProfile.id === rawBundleProfile.id
      ? authProfile
      : rawBundleProfile
  const initialLetter = (profile.displayName || 'U').trim().charAt(0).toUpperCase()
  const unlockedCount = achievements.filter((a) => a.unlocked).length

  const handleProfileSaved = async (updatedProfile: PlayerProfile) => {
    setProfileImmediate(updatedProfile)
    setBundle((prev) => (prev ? { ...prev, profile: updatedProfile } : prev))

    // Bắt buộc tải lại dữ liệu hồ sơ mới nhất từ bảng `profiles` để đồng bộ toàn bộ trang web không cần F5
    const [refreshedAuthProfile, refreshedBundle] = await Promise.all([
      refreshProfile(),
      userId ? fetchFullUserProfileBundle(userId, user) : Promise.resolve(null),
      refreshSocialData(),
    ])

    if (refreshedBundle) {
      setBundle(refreshedBundle)
    } else if (refreshedAuthProfile) {
      setBundle((prev) => (prev ? { ...prev, profile: refreshedAuthProfile } : prev))
    }

    setSaveSuccessNotice(
      'Đã lưu thay đổi hồ sơ! Tên hiển thị và ảnh đại diện mới đã được cập nhật tức thì.',
    )
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current)
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setSaveSuccessNotice(null)
    }, 4500)
  }

  return (
    <div className="min-h-[calc(100dvh-64px)] w-full bg-[#FAF7F2] text-stone-800">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-7 sm:px-6 lg:py-9">
        {/* Điều hướng phụ */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/leaderboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FFFDF9] px-3 py-1.5 text-xs font-bold text-stone-700 shadow-2xs transition hover:border-amber-400 hover:text-amber-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Bảng xếp hạng</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/games/rubik"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-amber-700"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Chơi Rubik 3D</span>
            </Link>
            <Link
              to="/games/sudoku"
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-800 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-stone-900"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Chơi Sudoku</span>
            </Link>
            <Link
              to="/games/caro"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-teal-700"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Chơi Cờ Caro</span>
            </Link>
          </div>
        </div>

        {saveSuccessNotice && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-teal-300 bg-teal-50/90 px-4 py-3 text-xs font-bold text-teal-900 shadow-2xs sm:text-sm">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
            <span>{saveSuccessNotice}</span>
          </div>
        )}

        {/* 1. KHU VỰC THÔNG TIN CÁ NHÂN & CẤP ĐỘ */}
        <section className="relative overflow-hidden rounded-3xl border border-[#E6DFD3] bg-gradient-to-br from-[#FFFDF9] via-[#FAF4E8] to-[#F2ECE1] p-6 shadow-sm sm:p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
              <div className="relative shrink-0">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 shrink-0 rounded-3xl object-cover shadow-md ring-4 ring-white sm:h-24 sm:w-24"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-500 to-teal-600 text-3xl font-black text-white shadow-md ring-4 ring-white sm:h-24 sm:w-24">
                    {initialLetter}
                  </div>
                )}

                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(true)}
                    title="Đổi ảnh đại diện & chỉnh sửa hồ sơ"
                    aria-label="Đổi ảnh đại diện"
                    className="absolute -right-1.5 -bottom-1.5 flex h-8 w-8 items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#FFFDF9] text-amber-700 shadow-md ring-2 ring-white transition hover:scale-105 hover:border-amber-400 hover:bg-amber-50 active:scale-95 sm:h-9 sm:w-9"
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-black tracking-tight text-stone-800 sm:text-3xl">
                    {profile.displayName}
                  </h1>
                  <RubikRankPill wins={profile.rubikWins} gamePrefix="Rubik" showWins />
                  <RubikRankPill wins={profile.caroWins} gamePrefix="Caro" showWins />
                  {isOwnProfile ? (
                    <>
                      <span className="rounded-full border border-teal-300 bg-teal-50 px-2.5 py-0.5 text-[11px] font-extrabold text-teal-800">
                        Hồ sơ của bạn
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsEditModalOpen(true)}
                        className="inline-flex min-h-[30px] items-center gap-1.5 rounded-xl border border-amber-400/80 bg-[#FFFDF9] px-3 py-1 text-xs font-extrabold text-amber-800 shadow-2xs transition hover:border-amber-500 hover:bg-amber-50 active:scale-95"
                      >
                        <Pencil className="h-3.5 w-3.5 text-amber-600" />
                        <span>Chỉnh sửa hồ sơ</span>
                      </button>
                    </>
                  ) : (
                    <FriendActionButton targetUserId={profile.id} />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-stone-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-amber-600" />
                    {formatJoinDateVi(profile.createdAt)}
                  </span>
                  <span className="text-stone-300">•</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-teal-600" />
                    Đã hoàn thành <strong className="text-stone-800">{totalGamesPlayed}</strong> ván đấu
                  </span>
                  <span className="text-stone-300">•</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Hash className="h-3.5 w-3.5 text-amber-600" />
                    Đã giải <strong className="text-stone-800">{sudokuSolvedCount}</strong> ván Sudoku
                  </span>
                </div>
              </div>
            </div>

            {/* Khối Huy hiệu Level/XP */}
            <div className="w-full lg:w-[360px]">
              <div className="flex flex-col justify-between rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-black text-amber-800">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    Level {profile.level}
                  </span>
                  <span className="font-mono text-sm font-black text-teal-700">
                    {profile.xp.toLocaleString('vi-VN')} XP
                  </span>
                </div>

                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#EAE2D3]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-teal-600 transition-all duration-500"
                    style={{ width: `${profile.currentLevelProgressPct}%` }}
                  />
                </div>

                <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium text-stone-500">
                  <span>Tiến độ cấp {profile.level}</span>
                  <span className="font-mono font-semibold text-stone-700">
                    {profile.xpIntoLevel}/{profile.xpNeededForNextLevel} XP ({profile.currentLevelProgressPct}%)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Tiến độ Rank Online cho cả 2 tựa game: Rubik 3D & Cờ Caro */}
          <div className="mt-5 grid grid-cols-1 gap-3.5 border-t border-[#E6DFD3] pt-5 md:grid-cols-2">
            <RubikRankProgressCard
              wins={profile.rubikWins}
              title="Rank Rubik Online 1v1"
              unitLabel="trận thắng Rubik"
              compact
            />
            <RubikRankProgressCard
              wins={profile.caroWins}
              title="Rank Cờ Caro Online 1v1"
              unitLabel="trận thắng Caro"
              compact
            />
          </div>
        </section>

        {/* 2. THỨ HẠNG TẠI SERVER (SERVER RANKINGS) */}
        <section className="flex flex-col gap-3.5">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-600" />
            <h2 className="text-lg font-black tracking-tight text-stone-800 sm:text-xl">
              Thứ hạng tại Server
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {/* Hạng Tổng XP Server */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-600 uppercase">
                  Hạng Tổng XP Server
                </span>
                <Crown className="h-4 w-4 text-amber-600" />
              </div>

              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-black text-amber-700">
                  {xpRank !== null ? `#${xpRank}` : '—'}
                </span>
                <span className="text-xs font-semibold text-stone-500">
                  / {totalServerPlayers} người chơi
                </span>
              </div>

              <div className="mt-2 text-xs font-medium text-stone-600">
                Tổng tích lũy:{' '}
                <strong className="font-mono text-teal-700">
                  {profile.xp.toLocaleString('vi-VN')} XP
                </strong>
              </div>
            </div>

            {/* Hạng từng chế độ Rubik 2x2, 3x3, 4x4 */}
            {CUBE_SIZES.map((sz) => {
              const r = rubikRankings[sz]
              return (
                <div
                  key={sz}
                  className={`flex flex-col justify-between rounded-2xl border p-4 shadow-xs ${
                    r.isServerRecordHolder
                      ? 'border-amber-400 bg-gradient-to-br from-amber-50/80 to-[#FFFDF9]'
                      : 'border-[#E6DFD3] bg-[#FFFDF9]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-600 uppercase">
                      Rubik {sz}×{sz}
                    </span>
                    {r.isServerRecordHolder ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-black text-white">
                        <Crown className="h-3 w-3" />
                        TOP 1 SR
                      </span>
                    ) : (
                      <Box className="h-4 w-4 text-teal-600" />
                    )}
                  </div>

                  <div className="mt-3 flex items-baseline gap-1.5">
                    {r.rank !== null ? (
                      <>
                        <span className="font-mono text-2xl font-black text-stone-800">
                          #{r.rank}
                        </span>
                        <span className="text-xs font-semibold text-stone-500">
                          / {r.totalPlayers} người chơi
                        </span>
                      </>
                    ) : (
                      <span className="text-sm font-bold text-stone-400">Chưa xếp hạng</span>
                    )}
                  </div>

                  <div className="mt-2 flex items-center gap-1.5 text-xs">
                    <span className="text-stone-500">PB tốt nhất:</span>
                    {r.pbTimeMs !== null ? (
                      <strong className="font-mono font-black text-teal-700">
                        {formatTimerMs(r.pbTimeMs)}
                      </strong>
                    ) : (
                      <span className="font-medium text-stone-400 italic">Chưa có kỷ lục</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Kỷ lục PB & Hạng từng độ khó Sudoku Trí Tuệ (Dễ, Trung bình, Khó) */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col justify-between rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-600 uppercase">
                  Tổng Sudoku Đã Giải
                </span>
                <Hash className="h-4 w-4 text-amber-600" />
              </div>

              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-black text-teal-700">
                  {sudokuSolvedCount}
                </span>
                <span className="text-xs font-semibold text-stone-500">bảng 9×9 hoàn thành</span>
              </div>

              <div className="mt-2 text-xs font-medium text-stone-600">
                Xếp hạng đua tốc độ không dùng gợi ý
              </div>
            </div>

            {SUDOKU_DIFFICULTIES.map((diff) => {
              const sRank = sudokuRankings[diff]
              const diffLabel = SUDOKU_DIFFICULTY_META[diff].label
              return (
                <div
                  key={diff}
                  className={`flex flex-col justify-between rounded-2xl border p-4 shadow-xs ${
                    sRank.isServerRecordHolder
                      ? 'border-amber-400 bg-gradient-to-br from-amber-50/80 to-[#FFFDF9]'
                      : 'border-[#E6DFD3] bg-[#FFFDF9]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-600 uppercase">
                      Sudoku • {diffLabel}
                    </span>
                    {sRank.isServerRecordHolder ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-black text-white">
                        <Crown className="h-3 w-3" />
                        TOP 1 SR
                      </span>
                    ) : (
                      <Hash className="h-4 w-4 text-teal-600" />
                    )}
                  </div>

                  <div className="mt-3 flex items-baseline gap-1.5">
                    {sRank.rank !== null ? (
                      <>
                        <span className="font-mono text-2xl font-black text-stone-800">
                          #{sRank.rank}
                        </span>
                        <span className="text-xs font-semibold text-stone-500">
                          / {sRank.totalPlayers} người chơi
                        </span>
                      </>
                    ) : (
                      <span className="text-sm font-bold text-stone-400">Chưa xếp hạng</span>
                    )}
                  </div>

                  <div className="mt-2 flex items-center gap-1.5 text-xs">
                    <span className="text-stone-500">PB tốt nhất:</span>
                    {sRank.pbTimeMs !== null ? (
                      <strong className="font-mono font-black text-teal-700">
                        {formatTimerMs(sRank.pbTimeMs)}
                      </strong>
                    ) : (
                      <span className="font-medium text-stone-400 italic">Chưa có kỷ lục</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* 3. BẢNG CỘT MỐC THÀNH TÍCH (ACHIEVEMENTS / MILESTONES) */}
        <section className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-teal-600" />
              <h2 className="text-lg font-black tracking-tight text-stone-800 sm:text-xl">
                Cột Mốc Thành Tích
              </h2>
            </div>
            <span className="rounded-full border border-[#E6DFD3] bg-[#FFFDF9] px-3 py-1 text-xs font-bold text-stone-700 shadow-2xs">
              Đã đạt <strong className="text-teal-700">{unlockedCount}</strong> / {achievements.length} huy hiệu
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
                  ach.unlocked
                    ? 'border-amber-400/80 bg-gradient-to-br from-amber-50/75 via-[#FFFDF9] to-teal-50/60 shadow-xs'
                    : 'border-[#E6DFD3] bg-[#F5EFE6]/65 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      ach.unlocked
                        ? 'border-amber-300 bg-amber-100 text-amber-700 shadow-2xs'
                        : 'border-[#DFD6C7] bg-[#EAE2D3] text-stone-500'
                    }`}
                  >
                    <AchievementIcon iconKey={ach.iconKey} unlocked={ach.unlocked} />
                  </div>

                  {ach.unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-teal-400/60 bg-teal-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                      <CheckCircle2 className="h-3 w-3" />
                      Đã đạt
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#D8CEBE] bg-[#EAE2D3] px-2 py-0.5 text-[10px] font-bold text-stone-600">
                      <Lock className="h-2.5 w-2.5" />
                      Chưa đạt
                    </span>
                  )}
                </div>

                <div>
                  <h3
                    className={`text-sm font-black ${
                      ach.unlocked ? 'text-stone-800' : 'text-stone-600'
                    }`}
                  >
                    {ach.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600">
                    {ach.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. LỊCH SỬ ĐẤU GẦN ĐÂY (10 VÁN GẦN NHẤT) */}
        <section className="flex flex-col gap-3.5 pb-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-600" />
              <h2 className="text-lg font-black tracking-tight text-stone-800 sm:text-xl">
                Lịch sử đấu gần đây
              </h2>
            </div>
            <span className="text-xs font-medium text-stone-500">10 ván gần nhất</span>
          </div>

          {recentMatches.length === 0 ? (
            <div className="rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] px-6 py-12 text-center shadow-xs">
              <p className="text-sm font-bold text-stone-700">
                Chưa có ván đấu nào được ghi nhận trên Server.
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Hoàn thành chế độ Freeplay trong Rubik 3D Master để lưu lịch sử thi đấu tại đây!
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9] shadow-sm">
              <div className="hidden grid-cols-12 items-center border-b border-[#E6DFD3] bg-[#F5EFE6] px-6 py-3 text-[11px] font-bold tracking-wider text-stone-600 uppercase sm:grid">
                <div className="col-span-4">Trò chơi &amp; Thời điểm</div>
                <div className="col-span-2 text-center">Chế độ</div>
                <div className="col-span-2 text-right">Thành tích</div>
                <div className="col-span-2 text-right">Số bước</div>
                <div className="col-span-2 text-right">Dấu ấn</div>
              </div>

              <div className="divide-y divide-[#EFE8DC]">
                {recentMatches.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-col gap-2 px-4 py-3.5 transition hover:bg-[#FAF6EE] sm:grid sm:grid-cols-12 sm:items-center sm:gap-0 sm:px-6"
                  >
                    <div className="sm:col-span-4">
                      <div className="flex items-center justify-between sm:block">
                        <span className="text-xs font-extrabold text-stone-800 sm:text-sm">
                          {m.gameLabel}
                        </span>
                        <span className="rounded-lg border border-[#E6DFD3] bg-[#F5EFE6] px-2 py-0.5 font-mono text-[11px] font-bold text-stone-700 sm:hidden">
                          {m.modeLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {formatMatchDateTimeVi(m.createdAt)}
                      </div>
                    </div>

                    <div className="hidden justify-center sm:col-span-2 sm:flex">
                      <span className="rounded-lg border border-[#E6DFD3] bg-[#F5EFE6] px-2.5 py-0.5 font-mono text-xs font-bold text-stone-700">
                        {m.modeLabel}
                      </span>
                    </div>

                    <div className="flex items-center justify-between sm:col-span-2 sm:justify-end">
                      <span className="text-xs text-stone-500 sm:hidden">Thời gian:</span>
                      <span className="inline-flex items-center gap-1 font-mono text-sm font-black text-teal-700">
                        <Timer className="h-3.5 w-3.5 text-teal-600" />
                        {formatTimerMs(m.timeMs)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between sm:col-span-2 sm:justify-end">
                      <span className="text-xs text-stone-500 sm:hidden">Số bước xoay:</span>
                      {m.moveCount !== null ? (
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-stone-700">
                          <Footprints className="h-3.5 w-3.5 text-stone-400" />
                          {m.moveCount} bước
                        </span>
                      ) : (
                        <span className="text-xs text-stone-400">—</span>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-1.5 sm:col-span-2">
                      {m.isSr && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-black text-white">
                          <Crown className="h-3 w-3" />
                          SR
                        </span>
                      )}
                      {m.isPb && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-teal-400 bg-teal-50 px-2 py-0.5 text-[10px] font-extrabold text-teal-800">
                          <Trophy className="h-3 w-3 text-teal-600" />
                          PB
                        </span>
                      )}
                      {!m.isSr && !m.isPb && (
                        <span className="text-[11px] font-medium text-stone-400">Hoàn thành</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {isOwnProfile && user && (
        <EditProfileModal
          isOpen={isEditModalOpen}
          user={user}
          profile={profile}
          onClose={() => setIsEditModalOpen(false)}
          onSaved={handleProfileSaved}
        />
      )}
    </div>
  )
}
