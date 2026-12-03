import { Keyboard, Layers2, RotateCcw, RotateCw } from 'lucide-react'
import { FACE_DEFAULT_COLOR, STICKER_HEX } from '../../../lib/cube'
import type { CubeSize, FaceName, MoveNotation } from '../../../lib/cube'

interface MoveControlsProps {
  cubeSize: CubeSize
  onMove: (notation: MoveNotation) => void
  activeMove: MoveNotation | null
  disabled?: boolean
}

const FACE_GROUPS: Array<{
  face: FaceName
  label: string
  cw: MoveNotation
  ccw: MoveNotation
  dbl: MoveNotation
  wideCw: MoveNotation
  wideCcw: MoveNotation
  wideDbl: MoveNotation
}> = [
  {
    face: 'U',
    label: 'Up • Trên',
    cw: 'U',
    ccw: "U'",
    dbl: 'U2',
    wideCw: 'Uw',
    wideCcw: "Uw'",
    wideDbl: 'Uw2',
  },
  {
    face: 'D',
    label: 'Down • Dưới',
    cw: 'D',
    ccw: "D'",
    dbl: 'D2',
    wideCw: 'Dw',
    wideCcw: "Dw'",
    wideDbl: 'Dw2',
  },
  {
    face: 'L',
    label: 'Left • Trái',
    cw: 'L',
    ccw: "L'",
    dbl: 'L2',
    wideCw: 'Lw',
    wideCcw: "Lw'",
    wideDbl: 'Lw2',
  },
  {
    face: 'R',
    label: 'Right • Phải',
    cw: 'R',
    ccw: "R'",
    dbl: 'R2',
    wideCw: 'Rw',
    wideCcw: "Rw'",
    wideDbl: 'Rw2',
  },
  {
    face: 'F',
    label: 'Front • Trước',
    cw: 'F',
    ccw: "F'",
    dbl: 'F2',
    wideCw: 'Fw',
    wideCcw: "Fw'",
    wideDbl: 'Fw2',
  },
  {
    face: 'B',
    label: 'Back • Sau',
    cw: 'B',
    ccw: "B'",
    dbl: 'B2',
    wideCw: 'Bw',
    wideCcw: "Bw'",
    wideDbl: 'Bw2',
  },
]

export function MoveControls({
  cubeSize,
  onMove,
  activeMove,
  disabled = false,
}: MoveControlsProps) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-3.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <h2 className="text-xs font-bold tracking-wide text-stone-800 uppercase sm:text-sm">
          Điều khiển lớp ngoài ({cubeSize}×{cubeSize})
        </h2>
        <div className="flex items-center gap-1 text-[11px] text-stone-500">
          <Keyboard className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>U D L R F B (+Shift = &apos;)</span>
        </div>
      </div>

      {/* 6 mặt ngoài (CW, CCW, 180°) */}
      <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
        {FACE_GROUPS.map(({ face, label, cw, ccw, dbl }) => {
          const colorHex = STICKER_HEX[FACE_DEFAULT_COLOR[face]]

          return (
            <div
              key={face}
              className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] p-2"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className="h-3 w-3 shrink-0 rounded-full ring-1 ring-stone-500/50"
                  style={{ backgroundColor: colorHex }}
                />
                <span className="truncate text-xs font-bold text-stone-700">{label}</span>
              </div>

              <div className="grid min-w-0 grid-cols-3 gap-1">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(cw)}
                  title={`Xoay ${cw} 90° thuận kim đồng hồ (Phím ${face})`}
                  className={`flex min-h-[38px] min-w-0 items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
                    activeMove === cw
                      ? 'border-teal-500 bg-teal-600 text-white shadow-2xs'
                      : 'border-[#DFD6C7] bg-white text-stone-800 hover:border-teal-500/60 hover:bg-teal-50'
                  }`}
                >
                  <RotateCw
                    className={`h-3 w-3 shrink-0 ${
                      activeMove === cw ? 'text-white' : 'text-teal-600'
                    }`}
                  />
                  <span>{cw}</span>
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(ccw)}
                  title={`Xoay ${ccw} 90° ngược kim đồng hồ (Shift + ${face})`}
                  className={`flex min-h-[38px] min-w-0 items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
                    activeMove === ccw
                      ? 'border-amber-600 bg-amber-600 text-white shadow-2xs'
                      : 'border-[#DFD6C7] bg-white text-stone-800 hover:border-amber-500/60 hover:bg-amber-50'
                  }`}
                >
                  <RotateCcw
                    className={`h-3 w-3 shrink-0 ${
                      activeMove === ccw ? 'text-white' : 'text-amber-600'
                    }`}
                  />
                  <span>{ccw}</span>
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(dbl)}
                  title={`Xoay ${dbl} 180°`}
                  className={`flex min-h-[38px] min-w-0 items-center justify-center rounded-lg border px-1 py-1.5 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
                    activeMove === dbl
                      ? 'border-stone-700 bg-stone-800 text-white'
                      : 'border-[#DFD6C7] bg-white text-stone-700 hover:border-stone-400 hover:bg-[#F5EFE6]'
                  }`}
                >
                  <span>{dbl}</span>
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Bổ sung ký hiệu xoay 2 lớp rộng riêng cho khối 4x4 */}
      {cubeSize === 4 && (
        <div className="flex min-w-0 flex-col gap-2 border-t border-[#E6DFD3] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-amber-700 uppercase">
              <Layers2 className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>Lớp rộng 4×4 (Wide Moves)</span>
            </div>
            <span className="text-[11px] text-stone-500">Giữ phím W + U/D/L/R/F/B</span>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-1.5">
            {FACE_GROUPS.map(({ face, wideCw, wideCcw, wideDbl }) => (
              <div
                key={`wide-${face}`}
                className="grid min-w-0 grid-cols-3 gap-1 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] p-1.5"
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(wideCw)}
                  title={`Xoay 2 lớp ${wideCw} thuận chiều (Giữ W + ${face})`}
                  className={`flex min-h-[36px] min-w-0 items-center justify-center rounded-md border px-1 py-1 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:opacity-45 ${
                    activeMove === wideCw
                      ? 'border-teal-600 bg-teal-600 text-white'
                      : 'border-[#DFD6C7] bg-white text-stone-800 hover:border-teal-500/60 hover:bg-teal-50'
                  }`}
                >
                  {wideCw}
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(wideCcw)}
                  title={`Xoay 2 lớp ${wideCcw} ngược chiều (Giữ W + Shift + ${face})`}
                  className={`flex min-h-[36px] min-w-0 items-center justify-center rounded-md border px-1 py-1 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:opacity-45 ${
                    activeMove === wideCcw
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : 'border-[#DFD6C7] bg-white text-stone-800 hover:border-amber-500/60 hover:bg-amber-50'
                  }`}
                >
                  {wideCcw}
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(wideDbl)}
                  title={`Xoay 2 lớp ${wideDbl} 180°`}
                  className={`flex min-h-[36px] min-w-0 items-center justify-center rounded-md border px-1 py-1 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:opacity-45 ${
                    activeMove === wideDbl
                      ? 'border-stone-700 bg-stone-800 text-white'
                      : 'border-[#DFD6C7] bg-white text-stone-700 hover:border-stone-400 hover:bg-[#F5EFE6]'
                  }`}
                >
                  {wideDbl}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
