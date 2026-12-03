import {
  Check,
  Crown,
  Eraser,
  Keyboard,
  Lightbulb,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  Undo2,
} from 'lucide-react'
import { formatTimerMs } from '../../../lib/cube'
import { SUDOKU_DIFFICULTIES, SUDOKU_DIFFICULTY_META } from '../../../lib/sudoku'
import type { SudokuDifficulty } from '../../../lib/sudoku'
import type { SubmitScoreReward } from '../../../lib/supabase'

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const

interface SudokuControlPanelProps {
  difficulty: SudokuDifficulty
  givenCount: number
  isNotesMode: boolean
  canUndo: boolean
  canErase: boolean
  hintsRemaining: number
  maxHints: number
  hintsUsed: number
  digitCounts: Record<number, number>
  isStarted: boolean
  isPaused: boolean
  isSolved: boolean
  isGameOver: boolean
  elapsedMs: number
  isLoggedIn: boolean
  isConfigured: boolean
  isSubmittingScore: boolean
  lastReward: SubmitScoreReward | null
  achievedLocalPb: boolean
  onSelectDifficulty: (diff: SudokuDifficulty) => void
  onInputDigit: (digit: number) => void
  onToggleNotes: () => void
  onUndo: () => void
  onErase: () => void
  onHint: () => void
  onNewPuzzle: () => void
  onReplaySamePuzzle: () => void
  onSignInGoogle: () => void
}

export function SudokuControlPanel({
  difficulty,
  givenCount,
  isNotesMode,
  canUndo,
  canErase,
  hintsRemaining,
  maxHints,
  hintsUsed,
  digitCounts,
  isStarted,
  isPaused,
  isSolved,
  isGameOver,
  elapsedMs,
  isLoggedIn,
  isConfigured,
  isSubmittingScore,
  lastReward,
  achievedLocalPb,
  onSelectDifficulty,
  onInputDigit,
  onToggleNotes,
  onUndo,
  onErase,
  onHint,
  onNewPuzzle,
  onReplaySamePuzzle,
  onSignInGoogle,
}: SudokuControlPanelProps) {
  const controlsDisabled = !isStarted || isPaused || isSolved || isGameOver
  const diffMeta = SUDOKU_DIFFICULTY_META[difficulty]

  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      {/* Thẻ Chúc mừng Hoàn thành 81/81 ô (PB / SR / XP giống hệt Rubik 3D) */}
      {isSolved && (
        <div className="flex flex-col gap-3 rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-50 via-[#FFFDF9] to-teal-50 p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 ring-1 ring-amber-300">
                <Crown className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-stone-800 uppercase sm:text-base">
                  Hoàn thành Sudoku {diffMeta.label}!
                </h3>
                <div className="font-mono text-lg font-black text-teal-700">
                  {formatTimerMs(elapsedMs)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onNewPuzzle}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Đề mới</span>
            </button>
          </div>

          {isSubmittingScore ? (
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Đang lưu thành tích &amp; kiểm tra Kỷ lục PB / SR...</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {lastReward?.isNewSr && hintsUsed === 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1 text-[11px] font-black text-white shadow-2xs">
                  <Crown className="h-3.5 w-3.5" />
                  <span>KỶ LỤC SERVER MỚI (+250 XP)</span>
                </span>
              )}

              {(lastReward?.isNewPb || achievedLocalPb) && (
                <span className="inline-flex items-center gap-1 rounded-full border border-teal-400 bg-teal-600 px-3 py-1 text-[11px] font-black text-white shadow-2xs">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>
                    {isLoggedIn ? 'KỶ LỤC CÁ NHÂN MỚI (+50 XP)' : 'KỶ LỤC CÁ NHÂN MỚI (Khách)'}
                  </span>
                </span>
              )}

              {lastReward && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-900">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                  <span>
                    Tổng nhận: +{lastReward.xpEarned} XP
                    {lastReward.leveledUp ? ` • Lên Level ${lastReward.newLevel}!` : ''}
                  </span>
                </span>
              )}

              {!isLoggedIn && (
                <span className="text-[11px] text-stone-600">
                  Đã lưu PB tạm thời trên trình duyệt. Đăng nhập Google để đua Top Server &amp; tích lũy XP!
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bàn phím số 1–9 & 4 Công cụ hỗ trợ thông minh */}
      <div className="flex flex-col gap-3.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-xs">
        {/* 4 Công cụ: Hoàn tác, Xóa ô, Ghi chú (N), Gợi ý (tối đa 2) */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            disabled={controlsDisabled || !canUndo}
            onClick={onUndo}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#DFD6C7] bg-[#FAF6EE] px-2 py-2.5 text-xs font-bold text-stone-700 transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Undo2 className="h-4 w-4 text-amber-600" />
            <span className="text-[11px]">Hoàn tác</span>
          </button>

          <button
            type="button"
            disabled={controlsDisabled || !canErase}
            onClick={onErase}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#DFD6C7] bg-[#FAF6EE] px-2 py-2.5 text-xs font-bold text-stone-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Eraser className="h-4 w-4 text-stone-600" />
            <span className="text-[11px]">Xóa ô</span>
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            onClick={onToggleNotes}
            className={`relative flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-extrabold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
              isNotesMode
                ? 'border-teal-500 bg-teal-600 text-white shadow-xs'
                : 'border-[#DFD6C7] bg-[#FAF6EE] text-stone-700 hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800'
            }`}
          >
            <span
              className={`absolute top-1 right-1.5 rounded-full px-1.5 text-[9px] font-black ${
                isNotesMode ? 'bg-white text-teal-800' : 'bg-[#EAE2D3] text-stone-600'
              }`}
            >
              {isNotesMode ? 'BẬT' : 'TẮT'}
            </span>
            <Pencil className="h-4 w-4" />
            <span className="text-[11px]">Nháp (N)</span>
          </button>

          <button
            type="button"
            disabled={controlsDisabled || hintsRemaining <= 0}
            onClick={onHint}
            className="relative flex flex-col items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50/80 px-2 py-2.5 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span className="absolute top-1 right-1.5 rounded-full bg-amber-600 px-1.5 font-mono text-[9px] font-black text-white">
              {hintsRemaining}/{maxHints}
            </span>
            <Lightbulb className="h-4 w-4 text-amber-600" />
            <span className="text-[11px]">Gợi ý</span>
          </button>
        </div>

        {/* Lưu ý rõ ràng về luật công bằng Kỷ lục Server (SR) khi dùng Gợi ý */}
        <div className="rounded-xl border border-[#EFE8DC] bg-[#FAF6EE] px-3 py-2 text-[11px] leading-snug text-stone-600">
          <strong className="text-amber-800">Lưu ý công bằng:</strong> Dùng gợi ý sẽ không được tính{' '}
          <strong>Kỷ lục Server (SR)</strong> và không lên Bảng xếp hạng Top thời gian.
        </div>

        {/* Bàn phím số 1–9 (9 cột trên mobile để thao tác 1 chạm gọn gàng, 3x3 lớn trên màn hình rộng) */}
        <div className="grid grid-cols-9 gap-1.5 sm:gap-2 lg:grid-cols-3">
          {DIGITS.map((d) => {
            const placedCount = digitCounts[d] ?? 0
            const completedDigit = placedCount >= 9

            return (
              <button
                key={d}
                type="button"
                disabled={controlsDisabled}
                onClick={() => onInputDigit(d)}
                className={`flex flex-col items-center justify-center rounded-xl border py-2.5 transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 lg:py-3 ${
                  isNotesMode
                    ? 'border-teal-300 bg-teal-50/60 text-teal-900 hover:bg-teal-100/80'
                    : completedDigit
                      ? 'border-[#E6DFD3] bg-[#F5EFE6]/70 text-stone-400 hover:bg-[#EFE8DC]'
                      : 'border-[#DFD6C7] bg-white text-stone-800 shadow-2xs hover:border-amber-500 hover:bg-amber-50/70 hover:text-amber-800'
                }`}
              >
                <span className="font-mono text-lg font-black leading-none sm:text-xl lg:text-2xl">
                  {d}
                </span>
                <span className="mt-1 hidden items-center gap-0.5 text-[10px] font-semibold text-stone-500 sm:inline-flex">
                  {completedDigit ? (
                    <>
                      <Check className="h-2.5 w-2.5 text-teal-600" />
                      <span className="text-teal-700">Đủ 9</span>
                    </>
                  ) : (
                    <span>Còn {Math.max(0, 9 - placedCount)}</span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Chọn Độ khó & Tạo đề mới / Chơi lại */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold tracking-wide text-stone-700 uppercase">
            Cấp độ đề bài ({givenCount}/81 ô cho sẵn)
          </span>
          <span className="rounded-full border border-teal-300 bg-teal-50 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-teal-800">
            +{diffMeta.baseXp} XP
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] p-1">
          {SUDOKU_DIFFICULTIES.map((diff) => {
            const meta = SUDOKU_DIFFICULTY_META[diff]
            return (
              <button
                key={diff}
                type="button"
                onClick={() => onSelectDifficulty(diff)}
                className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-extrabold transition ${
                  difficulty === diff
                    ? 'bg-white text-amber-800 shadow-2xs ring-1 ring-amber-500/40'
                    : 'text-stone-600 hover:text-stone-800'
                }`}
              >
                {meta.label}
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onReplaySamePuzzle}
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#DFD6C7] bg-[#F5EFE6] px-3 py-2 text-xs font-bold text-stone-700 transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Chơi lại đề này</span>
          </button>

          <button
            type="button"
            onClick={onNewPuzzle}
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.98]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sinh đề mới</span>
          </button>
        </div>

        {!isLoggedIn && (
          <button
            type="button"
            disabled={!isConfigured}
            onClick={onSignInGoogle}
            className="flex min-h-[38px] w-full items-center justify-center rounded-xl border border-teal-400 bg-teal-50 px-3 py-2 text-xs font-extrabold text-teal-800 transition hover:bg-teal-100 disabled:opacity-50"
          >
            Đăng nhập Google để lưu PB / SR &amp; cộng XP
          </button>
        )}
      </div>

      {/* Phím tắt bàn phím máy tính */}
      <div className="hidden flex-col gap-1.5 rounded-2xl border border-[#E6DFD3] bg-[#FAF6EE] p-3.5 text-[11px] text-stone-600 sm:flex">
        <div className="flex items-center gap-1.5 font-extrabold text-stone-800">
          <Keyboard className="h-3.5 w-3.5 text-amber-600" />
          <span>Phím tắt thao tác nhanh:</span>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          <span>
            <kbd className="rounded border border-[#D8CEBE] bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold">
              ↑ ↓ ← →
            </kbd>{' '}
            Di chuyển ô
          </span>
          <span>
            <kbd className="rounded border border-[#D8CEBE] bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold">
              1 – 9
            </kbd>{' '}
            Điền số / Ghi nháp
          </span>
          <span>
            <kbd className="rounded border border-[#D8CEBE] bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold">
              N
            </kbd>{' '}
            Bật/Tắt bút chì nháp
          </span>
          <span>
            <kbd className="rounded border border-[#D8CEBE] bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold">
              Backspace
            </kbd>{' '}
            Xóa ô đang chọn
          </span>
        </div>
      </div>
    </div>
  )
}
