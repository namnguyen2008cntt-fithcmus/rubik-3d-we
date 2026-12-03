import {
  ArrowRight,
  Box,
  Clock,
  Crown,
  Flame,
  Lock,
  Play,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react'
import { Link } from 'react-router-dom'

interface GameCatalogItem {
  id: 'rubik' | 'sudoku' | 'caro'
  title: string
  subtitle: string
  description: string
  badges: string[]
  xpRewardHint: string
  route?: string
  status: 'active' | 'coming_soon'
  headerBg: string
}

const GAMES_CATALOG: GameCatalogItem[] = [
  {
    id: 'rubik',
    title: 'Rubik 3D Master',
    subtitle: '2×2 • 3×3 • 4×4 Vui Học & Đua Tốc Độ',
    description:
      'Khám phá khối Rubik 3D trực quan trên cả 3 kích thước 2×2, 3×3, 4×4. Tích hợp Chế độ Học tập giải từng bước dễ hiểu (CFOP, Kociemba, Reduction + Parity) và Đua tốc độ chuẩn WCA tranh Kỷ lục.',
    badges: ['2×2 / 3×3 / 4×4', 'Hướng dẫn từng bước', 'Đua tốc độ WCA'],
    xpRewardHint: '+15 → +70 XP mỗi ván • PB +50 XP • SR +250 XP',
    route: '/games/rubik',
    status: 'active',
    headerBg: 'from-[#F7E8D0] via-[#EFE3CF] to-[#DCECE7]',
  },
  {
    id: 'sudoku',
    title: 'Sudoku Trí Tuệ',
    subtitle: 'Bảng số 9×9 • Đua Tốc Độ PB & SR',
    description:
      'Chinh phục bảng số logic 9×9 duy nhất 1 nghiệm qua 3 độ khó (Dễ, Trung bình, Khó). Tích hợp Ghi chú bút chì nháp tự xóa trùng, Hoàn tác, Gợi ý và Đồng hồ bấm giờ tranh Kỷ lục PB / SR!',
    badges: ['Dễ / Trung bình / Khó', 'Ghi chú nháp thông minh', 'Đua tốc độ PB / SR'],
    xpRewardHint: '+25 → +80 XP mỗi ván • PB +50 XP • SR +250 XP',
    route: '/games/sudoku',
    status: 'active',
    headerBg: 'from-[#F5EBDC] via-[#EEE2CF] to-[#DCECE7]',
  },
  {
    id: 'caro',
    title: 'Cờ Caro Đấu Trí',
    subtitle: 'Bàn giấy 15×15 • Cánh tay cầm bút • BO3',
    description:
      'Đấu trí chiến thuật 5 quân thẳng hàng trên trang vở kẻ ô 15×15 với hiệu ứng cánh tay cầm bút viết nét X/O sống động. Hỗ trợ Oẳn tù tì đầu trận, Đấu AI (Dễ / Khó) và Đấu Online 1v1!',
    badges: ['Bàn giấy 15×15', 'Đấu AI Dễ / Khó', 'Online 1v1 BO3'],
    xpRewardHint: '+20 → +40 XP thắng AI • Đấu 1v1 leo Rank Caro',
    route: '/games/caro',
    status: 'active',
    headerBg: 'from-[#F4E9DA] via-[#EDE0CE] to-[#DCECE7]',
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
    <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-stone-800/20 bg-stone-900 p-2.5 shadow-md transition duration-300 group-hover:scale-105 group-hover:rotate-3">
      {colors.map((hex, i) => (
        <div
          key={i}
          className="h-5 w-5 rounded-[4px]"
          style={{ backgroundColor: hex }}
        />
      ))}
    </div>
  )
}

/** Biểu tượng lưới số 3x3 đặc trưng cho Sudoku Trí Tuệ */
function SudokuMiniArtwork() {
  const cells = ['5', '3', '', '6', '', '9', '', '8', '1']
  return (
    <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[#D6C9B4] bg-[#FFFDF9] p-2 shadow-sm transition duration-300 group-hover:scale-105">
      {cells.map((val, idx) => (
        <div
          key={idx}
          className={`flex h-5 w-5 items-center justify-center rounded-[4px] font-mono text-[11px] font-black ${
            val
              ? idx % 2 === 0
                ? 'bg-amber-100 text-amber-800'
                : 'bg-teal-100 text-teal-800'
              : 'border border-dashed border-[#DFD5C5] bg-[#FAF6EE]'
          }`}
        >
          {val}
        </div>
      ))}
    </div>
  )
}

/** Biểu tượng bàn cờ X/O đặc trưng cho Cờ Caro Đấu Trí */
function CaroMiniArtwork() {
  const cells: Array<'X' | 'O' | ''> = ['X', 'O', '', 'O', 'X', 'O', '', '', 'X']
  return (
    <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[#D6C9B4] bg-[#FFFDF9] p-2 shadow-sm transition duration-300 group-hover:scale-105">
      {cells.map((mark, idx) => (
        <div
          key={idx}
          className="flex h-5 w-5 items-center justify-center rounded-[4px] border border-[#EAE1D3] bg-[#FAF6EE] font-sans text-xs font-black"
        >
          {mark === 'X' && <span className="text-amber-600">X</span>}
          {mark === 'O' && <span className="text-teal-600">O</span>}
        </div>
      ))}
    </div>
  )
}

export function HomePage() {
  return (
    <div className="min-h-[calc(100dvh-64px)] w-full bg-[#FAF7F2] text-stone-800">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-10 px-4 py-8 sm:px-6 lg:py-12">
        {/* Hero Banner chào mừng GamehubChildren */}
        <section className="relative overflow-hidden rounded-3xl border border-[#E6DFD3] bg-gradient-to-br from-[#FFFDF9] via-[#FAF4E8] to-[#F2ECE1] p-6 shadow-sm sm:p-10">
          <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-amber-400/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-teal-500/10 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-amber-50 px-3.5 py-1 text-xs font-bold text-amber-800">
                <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                <span>Sân Chơi Trí Tuệ &amp; Rèn Luyện Tư Duy Sáng Tạo</span>
              </div>

              <h1 className="text-2xl font-black tracking-tight text-stone-800 sm:text-4xl lg:text-5xl">
                Chào mừng đến với{' '}
                <span className="bg-gradient-to-r from-amber-600 to-teal-600 bg-clip-text text-transparent">
                  GamehubChildren
                </span>
              </h1>

              <p className="text-sm leading-relaxed text-stone-600 sm:text-base">
                Vừa học vừa chơi qua các thử thách logic 3D sinh động, học công thức giải từng bước dễ hiểu, tích lũy{' '}
                <strong className="text-amber-700">XP thăng cấp Level</strong> và cùng bạn bè chinh phục{' '}
                <strong className="text-teal-700">Bảng xếp hạng Kỷ lục</strong>.
              </p>

              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <Link
                  to="/games/rubik"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-600 px-5 py-3 text-sm font-extrabold text-white shadow-sm shadow-amber-600/20 transition hover:bg-amber-700 active:scale-95 sm:w-auto"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Chơi Rubik 3D</span>
                </Link>

                <Link
                  to="/games/sudoku"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-stone-800 px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-stone-900 active:scale-95 sm:w-auto"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Chơi Sudoku Trí Tuệ</span>
                </Link>

                <Link
                  to="/games/caro"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-teal-600 px-5 py-3 text-sm font-extrabold text-white shadow-sm shadow-teal-600/20 transition hover:bg-teal-700 active:scale-95 sm:w-auto"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Chơi Cờ Caro</span>
                </Link>

                <Link
                  to="/leaderboard"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] px-5 py-3 text-sm font-bold text-stone-700 shadow-2xs transition hover:border-teal-500/50 hover:bg-teal-50/50 hover:text-teal-800 sm:w-auto"
                >
                  <Trophy className="h-4 w-4 text-amber-600" />
                  <span>Xem Bảng xếp hạng</span>
                </Link>
              </div>
            </div>

            {/* Cụm thẻ điểm nhấn cơ chế thưởng */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[420px] lg:grid-cols-1">
              <div className="flex items-center gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-3.5 shadow-2xs">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-200">
                  <Zap className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-stone-800">Tích lũy XP mỗi ván</div>
                  <div className="text-[11px] text-stone-600">
                    Nhận ngay +15 đến +70 XP khi hoàn thành khối 2×2, 3×3, 4×4
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-3.5 shadow-2xs">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
                  <Flame className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-stone-800">Phá Kỷ lục Cá nhân (+50 XP)</div>
                  <div className="text-[11px] text-stone-600">
                    Thưởng pháo hoa chúc mừng khi vượt qua mốc thời gian của chính mình
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-3.5 shadow-2xs">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 ring-1 ring-orange-200">
                  <Crown className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-stone-800">Kỷ lục Server SR (+250 XP)</div>
                  <div className="text-[11px] text-stone-600">
                    Vươn lên dẫn đầu Top 1 toàn hệ thống với huy hiệu danh dự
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
              <h2 className="text-xl font-black tracking-tight text-stone-800 sm:text-2xl">
                Danh sách Game tại GamehubChildren
              </h2>
              <p className="text-xs text-stone-600 sm:text-sm">
                Chọn trò chơi yêu thích để học từng bước hoặc thi tài bấm giờ
              </p>
            </div>
            <span className="rounded-full border border-teal-300 bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-800 shadow-2xs">
              3/3 Game Đang Hoạt Động
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {GAMES_CATALOG.map((game) => {
              const isActive = game.status === 'active'

              return (
                <article
                  key={game.id}
                  className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border bg-[#FFFDF9] transition duration-300 ${
                    isActive
                      ? 'border-[#D8CEBE] shadow-sm hover:-translate-y-1 hover:border-amber-500/60 hover:shadow-md'
                      : 'border-[#E6DFD3] opacity-95 hover:border-[#D8CEBE]'
                  }`}
                >
                  <div>
                    {/* Banner đầu thẻ game */}
                    <div
                      className={`relative flex h-40 items-center justify-between gap-3 overflow-hidden border-b border-[#E6DFD3] bg-gradient-to-br ${game.headerBg} p-6`}
                    >
                      <div className="relative z-10 flex flex-col gap-2">
                        {isActive ? (
                          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-teal-500/40 bg-teal-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-2xs">
                            <span className="h-2 w-2 animate-ping rounded-full bg-amber-200" />
                            ĐANG HOẠT ĐỘNG
                          </span>
                        ) : (
                          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#D8CEBE] bg-[#FFFDF9]/90 px-2.5 py-0.5 text-[11px] font-bold text-stone-600">
                            <Clock className="h-3 w-3 text-amber-600" />
                            SẮP RA MẮT (COMING SOON)
                          </span>
                        )}

                        <h3 className="text-xl font-black text-stone-800">{game.title}</h3>
                        <p className="text-xs font-semibold text-stone-600">{game.subtitle}</p>
                      </div>

                      <div className="relative z-10 shrink-0">
                        {game.id === 'rubik' ? (
                          <RubikMiniArtwork />
                        ) : game.id === 'sudoku' ? (
                          <SudokuMiniArtwork />
                        ) : (
                          <CaroMiniArtwork />
                        )}
                      </div>
                    </div>

                    {/* Nội dung mô tả */}
                    <div className="flex flex-col gap-3.5 p-5">
                      <div className="flex flex-wrap gap-1.5">
                        {game.badges.map((b) => (
                          <span
                            key={b}
                            className="rounded-lg border border-[#E6DFD3] bg-[#F5EFE6] px-2.5 py-0.5 text-[11px] font-semibold text-stone-700"
                          >
                            {b}
                          </span>
                        ))}
                      </div>

                      <p className="text-xs leading-relaxed text-stone-600 sm:text-sm">
                        {game.description}
                      </p>
                    </div>
                  </div>

                  {/* Chân thẻ & nút hành động */}
                  <div className="flex flex-col gap-3 border-t border-[#E6DFD3] bg-[#FAF6EE] p-5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-teal-700">
                      <Box className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                      <span>{game.xpRewardHint}</span>
                    </div>

                    {isActive && game.route ? (
                      <Link
                        to={game.route}
                        className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.98]"
                      >
                        <span>Chơi ngay</span>
                        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="flex min-h-[42px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-[#E6DFD3] bg-[#EFE9DD] px-4 py-2.5 text-sm font-bold text-stone-500"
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
