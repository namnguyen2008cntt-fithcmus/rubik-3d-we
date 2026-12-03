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
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3.5 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <h2 className="text-xs font-semibold tracking-wide text-slate-200 uppercase sm:text-sm">
          Điều khiển lớp ngoài ({cubeSize}×{cubeSize})
        </h2>
        <div className="flex items-center gap-1 text-[11px] text-slate-400">
          <Keyboard className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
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
              className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 p-2"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/20"
                  style={{ backgroundColor: colorHex }}
                />
                <span className="truncate text-xs font-medium text-slate-300">{label}</span>
              </div>

              <div className="grid min-w-0 grid-cols-3 gap-1">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(cw)}
                  title={`Xoay ${cw} 90° thuận kim đồng hồ (Phím ${face})`}
                  className={`flex min-w-0 items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
                    activeMove === cw
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700/80 bg-slate-900 text-slate-100 hover:border-cyan-500/60 hover:bg-slate-800'
                  }`}
                >
                  <RotateCw className="h-3 w-3 shrink-0 text-cyan-400" />
                  <span>{cw}</span>
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(ccw)}
                  title={`Xoay ${ccw} 90° ngược kim đồng hồ (Shift + ${face})`}
                  className={`flex min-w-0 items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
                    activeMove === ccw
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700/80 bg-slate-900 text-slate-100 hover:border-amber-500/60 hover:bg-slate-800'
                  }`}
                >
                  <RotateCcw className="h-3 w-3 shrink-0 text-amber-400" />
                  <span>{ccw}</span>
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(dbl)}
                  title={`Xoay ${dbl} 180°`}
                  className={`flex min-w-0 items-center justify-center rounded-lg border px-1 py-1.5 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
                    activeMove === dbl
                      ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                      : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:border-violet-500/60 hover:bg-slate-800'
                  }`}
                >
                  <span>{dbl}</span>
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Bổ sung ký hiệu xoay 2 lớp rộng (Uw, Dw, Lw, Rw, Fw, Bw) riêng cho khối 4x4 */}
      {cubeSize === 4 && (
        <div className="flex min-w-0 flex-col gap-2 border-t border-slate-800/90 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-violet-300 uppercase">
              <Layers2 className="h-3.5 w-3.5 shrink-0 text-violet-400" />
              <span>Lớp rộng 4×4 (Wide Moves)</span>
            </div>
            <span className="text-[11px] text-slate-400">Giữ phím W + U/D/L/R/F/B</span>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-1.5">
            {FACE_GROUPS.map(({ face, wideCw, wideCcw, wideDbl }) => (
              <div
                key={`wide-${face}`}
                className="grid min-w-0 grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-950/70 p-1.5"
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(wideCw)}
                  title={`Xoay 2 lớp ${wideCw} thuận chiều (Giữ W + ${face})`}
                  className={`flex min-w-0 items-center justify-center rounded-md border px-1 py-1 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:opacity-45 ${
                    activeMove === wideCw
                      ? 'border-violet-400 bg-violet-500/25 text-violet-200'
                      : 'border-slate-700/80 bg-slate-900 text-slate-200 hover:border-violet-500/60 hover:bg-slate-800'
                  }`}
                >
                  {wideCw}
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(wideCcw)}
                  title={`Xoay 2 lớp ${wideCcw} ngược chiều (Giữ W + Shift + ${face})`}
                  className={`flex min-w-0 items-center justify-center rounded-md border px-1 py-1 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:opacity-45 ${
                    activeMove === wideCcw
                      ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                      : 'border-slate-700/80 bg-slate-900 text-slate-200 hover:border-amber-500/60 hover:bg-slate-800'
                  }`}
                >
                  {wideCcw}
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(wideDbl)}
                  title={`Xoay 2 lớp ${wideDbl} 180°`}
                  className={`flex min-w-0 items-center justify-center rounded-md border px-1 py-1 text-xs font-bold whitespace-nowrap transition active:scale-95 disabled:opacity-45 ${
                    activeMove === wideDbl
                      ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                      : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:border-cyan-500/60 hover:bg-slate-800'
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
