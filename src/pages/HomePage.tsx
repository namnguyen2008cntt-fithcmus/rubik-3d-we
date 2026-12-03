import {
  ArrowRight,
  Box,
  Clock,
  Crown,
  Flame,
  Grid2x2,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react'
import { Link } from 'react-router-dom'

interface GameCatalogItem {
  id: string
  title: string
  subtitle: string
  description: string
  badges: string[]
  xpRewardHint: string
  route?: string
  status: 'active' | 'coming_soon'
  accentGradient: string
}

const GAMES_CATALOG: GameCatalogItem[] = [
  {
    id: 'rubik',
    title: 'Rubik 3D Master',
    subtitle: '2×2 • 3×3 • 4×4 Speedcubing & AI Solver',
    description:
      'Trải nghiệm khối Rubik 3D chuẩn vật lý Quaternion trên cả 3 kích thước 2×2, 3×3, 4×4. Tích hợp Chế độ Học tập giải từng bước (CFOP, Kociemba, Reduction + Parity) và Đua tốc độ chuẩn WCA tranh Kỷ lục Server.',
    badges: ['2×2 / 3×3 / 4×4', 'Hướng dẫn từng bước', 'Đua tốc độ WCA'],
    xpRewardHint: '+15 → +70 XP mỗi ván • PB +50 XP • SR +250 XP',
    route: '/games/rubik',
    status: 'active',
    accentGradient: 'from-cyan-500 via-blue-600 to-emerald-500',
  },
  {
    id: '2048-neon',
    title: '2048 Cyber Tactics',
    subtitle: 'Chiến thuật ghép số tốc độ cao',
    description:
      'Phiên bản 2048 phong cách Cyberpunk với chế độ Time Attack tính điểm tốc độ, chuỗi Combo nhân hệ số XP và bảng xếp hạng tuần.',
    badges: ['Logic & Toán học', 'Combo XP', 'Time Attack'],
    xpRewardHint: 'Mở khóa trong bản cập nhật kế tiếp',
    status: 'coming_soon',
    accentGradient: 'from-violet-500 via-fuchsia-600 to-pink-500',
  },
  {
    id: 'minesweeper-blitz',
    title: 'Minesweeper Pro Arena',
    subtitle: 'Dò mìn chuẩn thi đấu không đoán mò',
    description:
      'Bản đồ sinh thuật toán No-Guessing công bằng 100%, đo chỉ số 3BV/s chuyên nghiệp và đua kỷ lục thời gian thực cùng cộng đồng.',
    badges: ['Phản xạ & Tư duy', '3BV/s Stats', 'No-Guess'],
    xpRewardHint: 'Mở khóa trong bản cập nhật kế tiếp',
    status: 'coming_soon',
    accentGradient: 'from-amber-500 via-orange-600 to-rose-500',
  },
]

function RubikMiniArtwork() {
  const colors = [
    '#F8FAFC',
    '#EF4444',
    '#10B981',
    '#FACC15',
    '#2563EB',
    '#F97316',
    '#10B981',
    '#F8FAFC',
    '#EF4444',
  ]
  return (
    <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/15 bg-slate-950/85 p-2.5 shadow-2xl shadow-cyan-500/20 transition duration-300 group-hover:scale-105 group-hover:rotate-3">
      {colors.map((hex, i) => (
        <div
          key={i}
          className="h-5 w-5 rounded-[4px] shadow-inner"
          style={{ backgroundColor: hex }}
        />
      ))}
    </div>
  )
}

export function HomePage() {
  return (
    <div className="min-h-[calc(100dvh-64px)] w-full bg-slate-950 text-slate-100">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-10 px-4 py-8 sm:px-6 lg:py-12">
        {/* Hero Banner Cổng Game */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 p-6 shadow-2xl sm:p-10">
          <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-violet-500/15 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-1 text-xs font-bold text-cyan-300">
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                <span>Sảnh Đấu Trí Tuệ &amp; Tốc Độ Trực Tuyến</span>
              </div>

              <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
                Chinh phục thử thách tại{' '}
                <span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-emerald-400 bg-clip-text text-transparent">
                  Arcade Game Hub
                </span>
              </h1>

              <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
                Rèn luyện tư duy thuật toán, bấm giờ tốc độ chuẩn thi đấu quốc tế, tích lũy{' '}
                <strong className="text-cyan-300">XP thăng cấp Level</strong> và ghi danh lên{' '}
                <strong className="text-amber-300">Bảng xếp hạng Kỷ lục Server</strong>. Hỗ trợ chơi ngay ở cả chế độ Khách lẫn đồng bộ đám mây qua Google.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/games/rubik"
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-cyan-500/25 transition hover:from-cyan-400 hover:to-blue-500 active:scale-95"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Chơi Rubik 3D Master ngay</span>
                </Link>

                <Link
                  to="/leaderboard"
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/90 px-5 py-3 text-sm font-bold text-slate-200 transition hover:border-amber-500/50 hover:bg-slate-800 hover:text-amber-300"
                >
                  <Trophy className="h-4 w-4 text-amber-400" />
                  <span>Xem Bảng xếp hạng</span>
                </Link>
              </div>
            </div>

            {/* Cụm thẻ điểm nhấn cơ chế thưởng */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[420px] lg:grid-cols-1">
              <div className="flex items-center gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/75 p-3.5 backdrop-blur-md">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <Zap className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Tích lũy XP mỗi ván</div>
                  <div className="text-[11px] text-slate-400">
                    Nhận ngay +15 đến +70 XP khi hoàn thành khối 2×2, 3×3, 4×4
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/75 p-3.5 backdrop-blur-md">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                  <Flame className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-200">Phá Kỷ lục Cá nhân (+50 XP)</div>
                  <div className="text-[11px] text-slate-400">
                    Thưởng nóng mỗi khi vượt qua mốc thời gian PB của chính bạn
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/75 p-3.5 backdrop-blur-md">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-400">
                  <Crown className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-fuchsia-200">Kỷ lục Server SR (+250 XP)</div>
                  <div className="text-[11px] text-slate-400">
                    Chiếm ngôi Top 1 toàn máy chủ với phần thưởng danh giá
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Lưới Danh Sách Game */}
        <section className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-black tracking-tight text-white sm:text-2xl">
                Danh sách Game
              </h2>
              <p className="text-xs text-slate-400 sm:text-sm">
                Chọn tựa game yêu thích để luyện tập hoặc tranh tài xếp hạng trực tuyến
              </p>
            </div>
            <span className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-400">
              1 Hoạt động • 2 Sắp ra mắt
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {GAMES_CATALOG.map((game) => {
              const isActive = game.status === 'active'

              return (
                <article
                  key={game.id}
                  className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border transition duration-300 ${
                    isActive
                      ? 'border-cyan-500/40 bg-slate-900/75 shadow-xl shadow-cyan-950/30 hover:-translate-y-1 hover:border-cyan-400/70'
                      : 'border-slate-800/80 bg-slate-900/40 opacity-90 hover:border-slate-700'
                  }`}
                >
                  <div>
                    {/* Banner đầu thẻ game */}
                    <div
                      className={`relative flex h-40 items-center justify-between overflow-hidden bg-gradient-to-br ${game.accentGradient} p-6`}
                    >
                      <div className="absolute inset-0 bg-slate-950/45 backdrop-blur-[1px]" />

                      <div className="relative z-10 flex flex-col gap-2">
                        {isActive ? (
                          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/25 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-200 backdrop-blur-md">
                            <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
                            ĐANG HOẠT ĐỘNG
                          </span>
                        ) : (
                          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-slate-500/40 bg-slate-900/75 px-2.5 py-0.5 text-[11px] font-bold text-slate-300 backdrop-blur-md">
                            <Clock className="h-3 w-3 text-amber-400" />
                            COMING SOON
                          </span>
                        )}

                        <h3 className="text-xl font-black text-white drop-shadow">{game.title}</h3>
                        <p className="text-xs font-medium text-slate-200/90">{game.subtitle}</p>
                      </div>

                      <div className="relative z-10 shrink-0">
                        {game.id === 'rubik' ? (
                          <RubikMiniArtwork />
                        ) : game.id === '2048-neon' ? (
                          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-slate-950/75 text-fuchsia-300 shadow-xl">
                            <Grid2x2 className="h-8 w-8" />
                          </div>
                        ) : (
                          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-slate-950/75 text-amber-300 shadow-xl">
                            <ShieldCheck className="h-8 w-8" />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Nội dung mô tả */}
                    <div className="flex flex-col gap-3.5 p-5">
                      <div className="flex flex-wrap gap-1.5">
                        {game.badges.map((b) => (
                          <span
                            key={b}
                            className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300"
                          >
                            {b}
                          </span>
                        ))}
                      </div>

                      <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
                        {game.description}
                      </p>
                    </div>
                  </div>

                  {/* Chân thẻ & nút hành động */}
                  <div className="flex flex-col gap-3 border-t border-slate-800/80 bg-slate-950/50 p-5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300/90">
                      <Box className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      <span>{game.xpRewardHint}</span>
                    </div>

                    {isActive && game.route ? (
                      <Link
                        to={game.route}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-cyan-500/20 transition hover:from-cyan-400 hover:to-blue-500 active:scale-[0.98]"
                      >
                        <span>Chơi ngay</span>
                        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-2.5 text-sm font-bold text-slate-500"
                      >
                        <Lock className="h-4 w-4" />
                        <span>Sắp ra mắt (Coming Soon)</span>
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
