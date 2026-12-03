import { CheckCircle2, Layers, Paintbrush, RotateCcw, Shuffle, Sparkles } from 'lucide-react'
import { WCA_SCRAMBLE_LENGTH } from '../../../lib/cube'
import type { CubeSize } from '../../../lib/cube'

interface ActionToolbarProps {
  cubeSize: CubeSize
  appMode: 'learn' | 'freeplay'
  onScramble: () => void
  onReset: () => void
  isPaintMode: boolean
  onTogglePaintMode: () => void
  isSolved: boolean
  queueLength: number
  activeMove: string | null
  moveCount: number
}

export function ActionToolbar({
  cubeSize,
  appMode,
  onScramble,
  onReset,
  isPaintMode,
  onTogglePaintMode,
  isSolved,
  queueLength,
  activeMove,
  moveCount,
}: ActionToolbarProps) {
  const pendingTotal = queueLength + (activeMove ? 1 : 0)
  const scrambleLen = WCA_SCRAMBLE_LENGTH[cubeSize]

  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-800/80 bg-slate-900/60 px-3.5 py-2.5 backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onScramble}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-cyan-500/20 transition hover:from-cyan-400 hover:to-blue-500 active:scale-95 sm:text-sm"
        >
          <Shuffle className="h-4 w-4 shrink-0" />
          <span>
            {appMode === 'freeplay'
              ? `New Scramble (${scrambleLen} bước)`
              : `Scramble (${scrambleLen} bước)`}
          </span>
        </button>

        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-rose-500/60 hover:bg-slate-800 hover:text-rose-300 active:scale-95 sm:text-sm"
        >
          <RotateCcw className="h-4 w-4 shrink-0" />
          <span>Reset</span>
        </button>

        {appMode === 'learn' && (
          <button
            type="button"
            onClick={onTogglePaintMode}
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition active:scale-95 sm:text-sm ${
              isPaintMode
                ? 'border-fuchsia-400 bg-fuchsia-500/25 text-fuchsia-200 shadow-sm shadow-fuchsia-500/25'
                : 'border-slate-700 bg-slate-800/90 text-slate-200 hover:border-fuchsia-500/60 hover:text-fuchsia-300'
            }`}
          >
            <Paintbrush className="h-4 w-4 shrink-0" />
            <span>{isPaintMode ? 'Đang nhập màu Rubik' : 'Nhập màu Rubik'}</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
            isSolved
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
          }`}
        >
          {isSolved ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Đã giải (Solved)</span>
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Chưa giải ({moveCount} bước)</span>
            </>
          )}
        </div>

        <div
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium transition ${
            pendingTotal > 0
              ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
              : 'border-slate-800 bg-slate-950/60 text-slate-400'
          }`}
        >
          <Layers className="h-3.5 w-3.5 shrink-0" />
          <span>Queue: {pendingTotal}</span>
        </div>
      </div>
    </div>
  )
}
