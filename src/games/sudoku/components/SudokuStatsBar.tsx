import { AlertCircle, Crown, Lightbulb, Pause, Play, Timer, Trophy } from 'lucide-react'
import { formatTimerMs } from '../../../lib/cube'
import { SUDOKU_DIFFICULTY_META } from '../../../lib/sudoku'
import type { SudokuDifficulty } from '../../../lib/sudoku'

interface SudokuStatsBarProps {
  difficulty: SudokuDifficulty
  elapsedMs: number
  isStarted: boolean
  isPaused: boolean
  isSolved: boolean
  isGameOver: boolean
  pbTimeMs: number | null
  srTimeMs: number | null
  mistakes: number
  maxMistakes: number
  hintsUsed: number
  maxHints: number
  onStart: () => void
  onTogglePause: () => void
}

export function SudokuStatsBar({
  difficulty,
  elapsedMs,
  isStarted,
  isPaused,
  isSolved,
  isGameOver,
  pbTimeMs,
  srTimeMs,
  mistakes,
  maxMistakes,
  hintsUsed,
  maxHints,
  onStart,
  onTogglePause,
}: SudokuStatsBarProps) {
  const diffLabel = SUDOKU_DIFFICULTY_META[difficulty].label
  const canPause = isStarted && !isSolved && !isGameOver

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-[#DFD6C7] bg-[#FFFDF9] p-3 shadow-xs sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Đồng hồ bấm giờ 00:00.00 + Nút Tạm dừng */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] px-3 py-1.5">
            <Timer
              className={`h-4 w-4 shrink-0 ${
                isSolved
                  ? 'text-teal-600'
                  : !isStarted || isPaused
                    ? 'text-stone-400'
                    : 'text-amber-600'
              }`}
            />
            <span
              className={`font-mono text-xl font-black tracking-wider sm:text-2xl ${
                isSolved ? 'text-teal-700' : !isStarted ? 'text-stone-500' : 'text-stone-900'
              }`}
            >
              {formatTimerMs(elapsedMs)}
            </span>
          </div>

          {!isStarted && !isSolved && !isGameOver ? (
            <button
              type="button"
              onClick={onStart}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-500 bg-amber-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-amber-700 active:scale-95"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Bắt đầu</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!canPause}
              onClick={onTogglePause}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                isPaused
                  ? 'border-amber-500 bg-amber-600 text-white shadow-2xs hover:bg-amber-700'
                  : 'border-[#DFD6C7] bg-[#F5EFE6] text-stone-700 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800'
              }`}
            >
              {isPaused ? (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Tiếp tục</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Tạm dừng</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Kỷ lục cá nhân (PB) & Kỷ lục Server (SR) */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-teal-300/80 bg-teal-50/70 px-2.5 py-1.5 text-xs">
            <Trophy className="h-3.5 w-3.5 shrink-0 text-teal-600" />
            <span className="font-semibold text-stone-600">PB ({diffLabel}):</span>
            <strong className="font-mono font-black text-teal-800">
              {pbTimeMs !== null ? formatTimerMs(pbTimeMs) : '—'}
            </strong>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-amber-300/80 bg-amber-50/75 px-2.5 py-1.5 text-xs">
            <Crown className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span className="font-semibold text-stone-600">SR ({diffLabel}):</span>
            <strong className="font-mono font-black text-amber-800">
              {srTimeMs !== null ? formatTimerMs(srTimeMs) : '—'}
            </strong>
          </div>
        </div>
      </div>

      {/* Dòng phụ: Số lỗi & Số lượt gợi ý */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE8DC] pt-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 font-bold ${
              mistakes >= maxMistakes ? 'text-rose-700' : 'text-stone-700'
            }`}
          >
            <AlertCircle
              className={`h-3.5 w-3.5 ${
                mistakes >= maxMistakes ? 'text-rose-600' : 'text-amber-600'
              }`}
            />
            <span>
              Lỗi: <strong>{mistakes}</strong>/{maxMistakes}
              {mistakes === maxMistakes && !isGameOver ? ' (Cảnh báo cuối!)' : ''}
            </span>
          </span>

          <span className="text-[#D8CEBE]">•</span>

          <span className="inline-flex items-center gap-1 font-bold text-stone-700">
            <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
            <span>
              Gợi ý đã dùng: <strong>{hintsUsed}</strong>/{maxHints}
            </span>
          </span>
        </div>

        {hintsUsed > 0 && (
          <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
            Đã dùng gợi ý • Không tính Kỷ lục Server (SR)
          </span>
        )}
      </div>
    </div>
  )
}
