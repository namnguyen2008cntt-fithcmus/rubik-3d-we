import { AlertOctagon, EyeOff, Hash, Play, RefreshCw, RotateCcw } from 'lucide-react'
import {
  SUDOKU_DIFFICULTIES,
  SUDOKU_DIFFICULTY_META,
  hasNoteDigit,
} from '../../../lib/sudoku'
import type {
  SudokuCoord,
  SudokuDifficulty,
  SudokuGrid,
  SudokuNotesGrid,
} from '../../../lib/sudoku'

interface SudokuBoard9x9Props {
  difficulty: SudokuDifficulty
  puzzle: SudokuGrid
  values: SudokuGrid
  notes: SudokuNotesGrid
  hintedCells: ReadonlySet<string>
  invalidCells: ReadonlySet<string>
  selectedCell: SudokuCoord | null
  isStarted: boolean
  isPaused: boolean
  isGameOver: boolean
  mistakes: number
  maxMistakes: number
  onSelectDifficulty: (diff: SudokuDifficulty) => void
  onSelectCell: (row: number, col: number) => void
  onStart: () => void
  onResume: () => void
  onReplaySamePuzzle: () => void
  onNewPuzzle: () => void
}

const NOTE_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const

export function SudokuBoard9x9({
  difficulty,
  puzzle,
  values,
  notes,
  hintedCells,
  invalidCells,
  selectedCell,
  isStarted,
  isPaused,
  isGameOver,
  mistakes,
  maxMistakes,
  onSelectDifficulty,
  onSelectCell,
  onStart,
  onResume,
  onReplaySamePuzzle,
  onNewPuzzle,
}: SudokuBoard9x9Props) {
  const isBoardHidden = !isStarted || isPaused
  const diffMeta = SUDOKU_DIFFICULTY_META[difficulty]

  const selectedValue =
    !isBoardHidden && selectedCell !== null
      ? values[selectedCell.row]?.[selectedCell.col] ?? 0
      : 0

  const selectedBoxR =
    !isBoardHidden && selectedCell !== null ? Math.floor(selectedCell.row / 3) : -1
  const selectedBoxC =
    !isBoardHidden && selectedCell !== null ? Math.floor(selectedCell.col / 3) : -1

  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      {/* Khung bảng Sudoku 9x9 phong cách giấy trắng ngà */}
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border-[2.5px] border-stone-800 bg-[#FFFDF9] shadow-md sm:rounded-3xl">
        {/* Lưới 9x9: Khi chưa bắt đầu (`!isStarted`) hoặc đang tạm dừng (`isPaused`), áp dụng `blur-md` mượt mà và KHÔNG render con số lên DOM */}
        <div
          className={`grid h-full w-full grid-cols-9 grid-rows-9 transition-all duration-300 ${
            isBoardHidden
              ? 'pointer-events-none scale-[1.01] blur-md select-none'
              : 'scale-100 blur-0'
          }`}
        >
          {Array.from({ length: 9 }).map((_, r) =>
            Array.from({ length: 9 }).map((__, c) => {
              const key = `${r}:${c}`

              // Đường viền đậm phân tách rõ 9 vùng 3x3
              const rightBorderClass =
                c === 8
                  ? ''
                  : c === 2 || c === 5
                    ? 'border-r-[2.5px] border-r-stone-800'
                    : 'border-r border-r-[#DFD6C7]'

              const bottomBorderClass =
                r === 8
                  ? ''
                  : r === 2 || r === 5
                    ? 'border-b-[2.5px] border-b-stone-800'
                    : 'border-b border-b-[#DFD6C7]'

              if (isBoardHidden) {
                return (
                  <button
                    key={key}
                    type="button"
                    disabled
                    tabIndex={-1}
                    aria-hidden="true"
                    className={`relative flex items-center justify-center p-0.5 select-none ${rightBorderClass} ${bottomBorderClass} ${
                      (Math.floor(r / 3) + Math.floor(c / 3)) % 2 === 1
                        ? 'bg-[#F6F0E4]'
                        : 'bg-[#FFFDF9]'
                    }`}
                  />
                )
              }

              const isGiven = puzzle[r][c] !== 0
              const isHinted = hintedCells.has(key)
              const val = values[r][c]
              const noteMask = notes[r][c]
              const isInvalid = invalidCells.has(key)

              const isSelected =
                selectedCell !== null && selectedCell.row === r && selectedCell.col === c
              const isPeer =
                !isSelected &&
                selectedCell !== null &&
                (selectedCell.row === r ||
                  selectedCell.col === c ||
                  (Math.floor(r / 3) === selectedBoxR && Math.floor(c / 3) === selectedBoxC))
              const isSameNumber =
                !isSelected && selectedValue !== 0 && val === selectedValue

              let bgClass = 'bg-[#FFFDF9] hover:bg-[#FAF4E8]'
              if (isSelected) {
                bgClass = isInvalid
                  ? 'bg-rose-200/90 ring-2 ring-inset ring-rose-600'
                  : 'bg-amber-200/80 ring-2 ring-inset ring-amber-600'
              } else if (isInvalid) {
                bgClass = 'bg-rose-100/90 ring-1 ring-inset ring-rose-400'
              } else if (isSameNumber) {
                bgClass = 'bg-amber-100'
              } else if (isPeer) {
                bgClass = 'bg-[#F4EDE0]'
              }

              let textColorClass = 'font-extrabold text-teal-700'
              if (isGiven) {
                textColorClass = 'font-black text-stone-800'
              } else if (isInvalid) {
                textColorClass = 'font-black text-rose-600'
              } else if (isHinted) {
                textColorClass = 'font-extrabold text-amber-700'
              }

              return (
                <button
                  key={key}
                  type="button"
                  disabled={isGameOver}
                  onClick={() => onSelectCell(r, c)}
                  aria-label={`Hàng ${r + 1} Cột ${c + 1}`}
                  className={`relative flex items-center justify-center p-0.5 transition-colors select-none focus:outline-none ${rightBorderClass} ${bottomBorderClass} ${bgClass}`}
                >
                  {val !== 0 ? (
                    <span
                      className={`font-mono text-lg leading-none sm:text-2xl md:text-[26px] ${textColorClass}`}
                    >
                      {val}
                    </span>
                  ) : noteMask !== 0 ? (
                    <div className="grid h-full w-full grid-cols-3 grid-rows-3 items-center justify-items-center p-[1px]">
                      {NOTE_DIGITS.map((d) => {
                        const active = hasNoteDigit(noteMask, d)
                        const matchSelected = selectedValue !== 0 && d === selectedValue
                        return (
                          <span
                            key={d}
                            className={`font-mono text-[8px] leading-none sm:text-[10px] ${
                              active
                                ? matchSelected
                                  ? 'rounded-[2px] bg-amber-200/90 px-0.5 font-black text-amber-900'
                                  : 'font-bold text-stone-500'
                                : 'opacity-0'
                            }`}
                          >
                            {d}
                          </span>
                        )
                      })}
                    </div>
                  ) : null}
                </button>
              )
            }),
          )}
        </div>

        {/* Lớp phủ (Overlay) chờ Bắt đầu (`isStarted === false`) với hiệu ứng tan biến mượt 300ms */}
        <div
          aria-hidden={isStarted || isGameOver}
          className={`absolute inset-0 z-20 flex items-center justify-center p-4 transition-all duration-300 ${
            !isStarted && !isGameOver
              ? 'pointer-events-auto scale-100 opacity-100'
              : 'pointer-events-none scale-95 opacity-0'
          }`}
        >
          <div className="flex w-full max-w-sm flex-col items-center gap-3.5 rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9]/85 p-6 text-center shadow-lg backdrop-blur-md sm:p-7">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/80 bg-amber-50 text-amber-600 shadow-2xs">
              <Hash className="h-6 w-6" />
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50/90 px-3.5 py-1 text-xs font-extrabold text-amber-900">
              Chế độ: {diffMeta.label}
            </span>

            {/* Cho phép đổi nhanh Dễ / Trung bình / Khó ngay trên thẻ phủ */}
            <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-[#E6DFD3] bg-[#F5EFE6]/90 p-1">
              {SUDOKU_DIFFICULTIES.map((diff) => (
                <button
                  key={diff}
                  type="button"
                  tabIndex={!isStarted && !isGameOver ? 0 : -1}
                  onClick={() => onSelectDifficulty(diff)}
                  className={`min-h-[32px] rounded-lg px-2 py-1 text-xs font-extrabold transition ${
                    difficulty === diff
                      ? 'bg-white text-amber-800 shadow-2xs ring-1 ring-amber-500/40'
                      : 'text-stone-600 hover:text-stone-800'
                  }`}
                >
                  {SUDOKU_DIFFICULTY_META[diff].label}
                </button>
              ))}
            </div>

            <p className="max-w-[275px] text-xs leading-relaxed font-medium text-stone-600 sm:text-sm">
              Nhấn <strong className="text-stone-800">Bắt đầu</strong> để mở bàn cờ và kích hoạt
              đồng hồ tính giờ
            </p>

            <button
              type="button"
              tabIndex={!isStarted && !isGameOver ? 0 : -1}
              onClick={onStart}
              className="mt-0.5 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-amber-700 active:scale-95"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Bắt đầu</span>
            </button>
          </div>
        </div>

        {/* Lớp phủ Tạm dừng (`isStarted === true && isPaused === true`) */}
        <div
          aria-hidden={!isStarted || !isPaused || isGameOver}
          className={`absolute inset-0 z-20 flex items-center justify-center p-4 transition-all duration-300 ${
            isStarted && isPaused && !isGameOver
              ? 'pointer-events-auto scale-100 opacity-100'
              : 'pointer-events-none scale-95 opacity-0'
          }`}
        >
          <div className="flex w-full max-w-sm flex-col items-center gap-3.5 rounded-3xl border border-[#E6DFD3] bg-[#FFFDF9]/85 p-6 text-center shadow-lg backdrop-blur-md sm:p-7">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/80 bg-amber-50 text-amber-600 shadow-2xs">
              <EyeOff className="h-6 w-6" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-black text-stone-800 sm:text-lg">
                Đang Tạm Dừng Bấm Giờ
              </h3>
              <p className="max-w-[270px] text-xs leading-relaxed text-stone-600 sm:text-sm">
                Các con số trên bàn cờ được làm mờ tạm thời để đảm bảo công bằng cho Kỷ lục thời
                gian.
              </p>
            </div>

            <button
              type="button"
              tabIndex={isStarted && isPaused && !isGameOver ? 0 : -1}
              onClick={onResume}
              className="mt-0.5 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-amber-700 active:scale-95"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Tiếp tục</span>
            </button>
          </div>
        </div>

        {/* Bảng Thua Ván khi sai quá giới hạn 3 lần */}
        {isGameOver && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-[#FFFDF9]/96 p-6 text-center backdrop-blur-xs">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-300 bg-rose-50 text-rose-600 shadow-xs">
              <AlertOctagon className="h-7 w-7" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-black text-stone-800 uppercase sm:text-xl">
                Chưa hoàn thành ván đấu!
              </h3>
              <p className="max-w-xs text-xs leading-relaxed text-stone-600 sm:text-sm">
                Bạn đã điền sai <strong className="text-rose-700">{mistakes} lần</strong> (vượt quá
                giới hạn tối đa {maxMistakes} lần sai mỗi ván).
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onReplaySamePuzzle}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#DFD6C7] bg-[#F5EFE6] px-4 py-2.5 text-xs font-extrabold text-stone-800 transition hover:border-amber-400 hover:bg-amber-50 sm:text-sm"
              >
                <RotateCcw className="h-4 w-4 text-amber-600" />
                <span>Chơi lại ván này</span>
              </button>

              <button
                type="button"
                onClick={onNewPuzzle}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700 sm:text-sm"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Đề mới</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
