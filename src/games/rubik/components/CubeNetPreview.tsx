import { AlertTriangle, CheckCircle2, Grid3x3, Info, Lock, Paintbrush, RotateCcw } from 'lucide-react'
import { COLOR_VIETNAMESE_NAME, STICKER_HEX, inferCubeSizeFromState } from '../../../lib/cube'
import type { CubeSize, CubeStateNxN, FaceName, StickerColor, ValidationResult } from '../../../lib/cube'

interface CubeNetPreviewProps {
  state54: CubeStateNxN
  isPaintMode?: boolean
  selectedColor?: StickerColor
  onSelectColor?: (color: StickerColor) => void
  onPaintSticker?: (face: FaceName, index: number) => void
  onFillSolved?: () => void
  validation?: ValidationResult
  centerWarning?: string | null
}

const PALETTE_COLORS: StickerColor[] = ['W', 'Y', 'G', 'B', 'R', 'O']

function getCellSizeClass(size: CubeSize, interactive: boolean): string {
  if (size === 2) {
    return interactive ? 'h-6 w-6 sm:h-7 sm:w-7' : 'h-4 w-4'
  }
  if (size === 4) {
    return interactive ? 'h-4 w-4 sm:h-[18px] sm:w-[18px]' : 'h-2.5 w-2.5'
  }
  return interactive ? 'h-5 w-5 sm:h-6 sm:w-6' : 'h-3.5 w-3.5'
}

function getGridColsClass(size: CubeSize): string {
  if (size === 2) return 'grid-cols-2'
  if (size === 4) return 'grid-cols-4'
  return 'grid-cols-3'
}

function FaceGrid({
  face,
  size,
  stickers,
  interactive,
  onPaintSticker,
}: {
  face: FaceName
  size: CubeSize
  stickers: StickerColor[]
  interactive: boolean
  onPaintSticker?: (face: FaceName, index: number) => void
}) {
  const cellSize = getCellSizeClass(size, interactive)
  const gridCols = getGridColsClass(size)

  // Giữ khung viền nhựa đen stone-900 quanh các ô màu để màu Trắng luôn nổi bật rõ nét trên nền trang sáng
  return (
    <div
      className={`relative grid ${gridCols} gap-[2px] rounded-md bg-stone-900 p-[3px] shadow-2xs ring-1 ring-stone-400/50`}
    >
      {stickers.map((color, idx) => {
        const isLockedCenter = size === 3 && idx === 4
        const showFaceBadge =
          (size === 3 && idx === 4) ||
          (size === 2 && idx === 0 && !interactive) ||
          (size === 4 && idx === 5 && !interactive)

        if (!interactive) {
          return (
            <div
              key={`${face}-${idx}`}
              className={`flex ${cellSize} items-center justify-center rounded-[2px]`}
              style={{ backgroundColor: STICKER_HEX[color] }}
            >
              {showFaceBadge && (
                <span className="text-[7px] leading-none font-extrabold text-stone-900/80 select-none">
                  {face}
                </span>
              )}
            </div>
          )
        }

        return (
          <button
            key={`${face}-${idx}`}
            type="button"
            onClick={() => onPaintSticker?.(face, idx)}
            title={
              isLockedCenter
                ? `Viên tâm mặt ${face} trên khối 3×3 cố định chuẩn quốc tế`
                : `Bấm để tô màu ô ${idx + 1} mặt ${face}`
            }
            className={`flex ${cellSize} items-center justify-center rounded-[2px] transition ${
              isLockedCenter
                ? 'cursor-not-allowed opacity-95 ring-1 ring-stone-900/60'
                : 'cursor-pointer hover:scale-110 hover:ring-2 hover:ring-amber-400 active:scale-95'
            }`}
            style={{ backgroundColor: STICKER_HEX[color] }}
          >
            {isLockedCenter && (
              <span className="flex items-center justify-center text-[9px] leading-none font-black text-stone-900/85 select-none">
                {face}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function CubeNetPreview({
  state54,
  isPaintMode = false,
  selectedColor = 'W',
  onSelectColor,
  onPaintSticker,
  onFillSolved,
  validation,
  centerWarning,
}: CubeNetPreviewProps) {
  const size = inferCubeSizeFromState(state54)
  const totalStickers = 6 * size * size
  const expectedPerColor = size * size

  return (
    <div
      className={`flex min-w-0 flex-col gap-3 rounded-2xl border p-3.5 shadow-xs transition ${
        isPaintMode
          ? 'border-amber-400 bg-[#FFFDF9] ring-1 ring-amber-400/25'
          : 'border-[#E6DFD3] bg-[#FFFDF9]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-stone-800 uppercase">
          {isPaintMode ? (
            <Paintbrush className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          ) : (
            <Grid3x3 className="h-3.5 w-3.5 shrink-0 text-teal-600" />
          )}
          <span>
            {isPaintMode
              ? `Tô màu 2D Net (${totalStickers} ô)`
              : `Đồng bộ ${totalStickers} ô màu (2D Net)`}
          </span>
        </div>

        {isPaintMode && onFillSolved ? (
          <button
            type="button"
            onClick={onFillSolved}
            className="flex items-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#F5EFE6] px-2 py-1 text-[11px] font-bold text-stone-700 transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Đặt màu chuẩn</span>
          </button>
        ) : (
          <span className="text-[11px] font-medium text-stone-500">
            6 mặt × {expectedPerColor} ô
          </span>
        )}
      </div>

      {isPaintMode && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-1.5">
            {PALETTE_COLORS.map((color) => {
              const isSelected = selectedColor === color
              const count = validation?.colorCounts[color] ?? expectedPerColor
              const isCountOk = count === expectedPerColor
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => onSelectColor?.(color)}
                  className={`flex min-w-0 items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-bold transition active:scale-95 ${
                    isSelected
                      ? 'border-amber-500 bg-amber-50 text-stone-900 shadow-2xs ring-1 ring-amber-400/50'
                      : 'border-[#E6DFD3] bg-[#FAF6EE] text-stone-700 hover:border-[#D5C9B6]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-sm ring-1 ring-stone-700/60"
                      style={{ backgroundColor: STICKER_HEX[color] }}
                    />
                    <span className="truncate">{COLOR_VIETNAMESE_NAME[color]}</span>
                  </span>
                  <span
                    className={`shrink-0 font-mono text-[10px] font-extrabold ${
                      isCountOk ? 'text-teal-700' : 'text-rose-600'
                    }`}
                  >
                    {count}/{expectedPerColor}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-stone-600">
            {size === 3 ? (
              <>
                <Lock className="h-3 w-3 shrink-0 text-stone-500" />
                <span>Khối 3×3: 6 viên tâm cố định chuẩn quốc tế.</span>
              </>
            ) : (
              <>
                <Info className="h-3 w-3 shrink-0 text-teal-600" />
                <span>
                  Khối {size}×{size}: Toàn bộ {totalStickers} ô đều có thể tô tự do (mỗi màu đủ {expectedPerColor} ô).
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Sơ đồ trải phẳng 6 mặt trên nền be cát dịu */}
      <div className="flex justify-center overflow-x-auto rounded-xl border border-[#EFE8DC] bg-[#F5EFE6]/75 py-2.5">
        <div className="grid grid-cols-4 gap-1.5">
          <div />
          <FaceGrid
            face="U"
            size={size}
            stickers={state54.U}
            interactive={isPaintMode}
            onPaintSticker={onPaintSticker}
          />
          <div />
          <div />

          <FaceGrid
            face="L"
            size={size}
            stickers={state54.L}
            interactive={isPaintMode}
            onPaintSticker={onPaintSticker}
          />
          <FaceGrid
            face="F"
            size={size}
            stickers={state54.F}
            interactive={isPaintMode}
            onPaintSticker={onPaintSticker}
          />
          <FaceGrid
            face="R"
            size={size}
            stickers={state54.R}
            interactive={isPaintMode}
            onPaintSticker={onPaintSticker}
          />
          <FaceGrid
            face="B"
            size={size}
            stickers={state54.B}
            interactive={isPaintMode}
            onPaintSticker={onPaintSticker}
          />

          <div />
          <FaceGrid
            face="D"
            size={size}
            stickers={state54.D}
            interactive={isPaintMode}
            onPaintSticker={onPaintSticker}
          />
          <div />
          <div />
        </div>
      </div>

      {isPaintMode && centerWarning && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
          {centerWarning}
        </div>
      )}

      {isPaintMode && validation && (
        <div
          className={`rounded-xl border px-3 py-2.5 text-xs ${
            validation.valid
              ? 'border-teal-300 bg-teal-50 text-teal-900'
              : 'border-rose-300 bg-rose-50 text-rose-900'
          }`}
        >
          {validation.valid ? (
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
              <span>
                Trạng thái {size}×{size} hợp lệ 100% — sẵn sàng bấm &ldquo;Giải Rubik&rdquo;!
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 font-bold text-rose-800">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>Phát hiện lỗi trạng thái Rubik {size}×{size}:</span>
              </div>
              <ul className="list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-rose-800">
                {validation.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
