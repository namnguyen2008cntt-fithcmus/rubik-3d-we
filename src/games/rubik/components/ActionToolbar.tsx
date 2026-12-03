import {
  CheckCircle2,
  Layers,
  Paintbrush,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { WCA_SCRAMBLE_LENGTH } from '../../../lib/cube'
import type { CubeSize } from '../../../lib/cube'

interface ActionToolbarProps {
  cubeSize: CubeSize
  appMode: 'learn' | 'freeplay' | 'online'
  isOnlineMatchLocked?: boolean
  onScramble: () => void
  onReset: () => void
  isPaintMode: boolean
  onTogglePaintMode: () => void
  isSoundEnabled: boolean
  onToggleSound: () => void
  isSolved: boolean
  queueLength: number
  activeMove: string | null
  moveCount: number
}

export function ActionToolbar({
  cubeSize,
  appMode,
  isOnlineMatchLocked = false,
  onScramble,
  onReset,
  isPaintMode,
  onTogglePaintMode,
  isSoundEnabled,
  onToggleSound,
  isSolved,
  queueLength,
  activeMove,
  moveCount,
}: ActionToolbarProps) {
  const pendingTotal = queueLength + (activeMove ? 1 : 0)
  const scrambleLen = WCA_SCRAMBLE_LENGTH[cubeSize]

  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] px-3 py-2.5 shadow-xs sm:px-3.5">
      <div className="flex flex-wrap items-center gap-2">
        {appMode !== 'online' && (
          <>
            <button
              type="button"
              onClick={onScramble}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700 active:scale-95 sm:px-3.5 sm:text-sm"
            >
              <Shuffle className="h-4 w-4 shrink-0" />
              <span>
                {appMode === 'freeplay'
                  ? `New Scramble (${scrambleLen})`
                  : `Scramble (${scrambleLen})`}
              </span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] px-3 py-2 text-xs font-bold text-stone-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 active:scale-95 sm:px-3.5 sm:text-sm"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>Reset</span>
            </button>
          </>
        )}

        {appMode === 'online' && !isOnlineMatchLocked && (
          <button
            type="button"
            onClick={onReset}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] px-3 py-2 text-xs font-bold text-stone-700 transition hover:bg-[#EAE1D3] sm:px-3.5 sm:text-sm"
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            <span>Đặt lại khối nháp</span>
          </button>
        )}

        {appMode === 'learn' && (
          <button
            type="button"
            onClick={onTogglePaintMode}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 sm:px-3.5 sm:text-sm ${
              isPaintMode
                ? 'border-amber-500 bg-amber-100 text-amber-900 shadow-2xs'
                : 'border-[#E6DFD3] bg-[#F5EFE6] text-stone-700 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800'
            }`}
          >
            <Paintbrush className="h-4 w-4 shrink-0 text-amber-600" />
            <span>{isPaintMode ? 'Đang nhập màu' : 'Nhập màu Rubik'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleSound}
          title={isSoundEnabled ? 'Tắt âm thanh xoay Rubik' : 'Bật âm thanh xoay Rubik'}
          aria-label={isSoundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition active:scale-95 ${
            isSoundEnabled
              ? 'border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100'
              : 'border-[#E6DFD3] bg-[#F5EFE6] text-stone-500 hover:text-stone-700'
          }`}
        >
          {isSoundEnabled ? (
            <Volume2 className="h-4 w-4 shrink-0 text-teal-600" />
          ) : (
            <VolumeX className="h-4 w-4 shrink-0 text-stone-400" />
          )}
          <span className="hidden sm:inline">{isSoundEnabled ? 'Âm thanh' : 'Đã tắt tiếng'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-xs sm:gap-2">
        <div
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold ${
            isSolved
              ? 'border-teal-300 bg-teal-50 text-teal-800'
              : 'border-amber-300 bg-amber-50 text-amber-800'
          }`}
        >
          {isSolved ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-teal-600" />
              <span>Đã giải</span>
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{moveCount} bước</span>
            </>
          )}
        </div>

        <div
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold transition ${
            pendingTotal > 0
              ? 'border-amber-400 bg-amber-100 text-amber-900'
              : 'border-[#E6DFD3] bg-[#F5EFE6] text-stone-600'
          }`}
        >
          <Layers className="h-3.5 w-3.5 shrink-0" />
          <span>Queue: {pendingTotal}</span>
        </div>
      </div>
    </div>
  )
}
