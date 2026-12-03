import { History } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { MoveNotation } from '../../../lib/cube'

interface MoveHistoryBarProps {
  history: MoveNotation[]
  activeMove: MoveNotation | null
}

export function MoveHistoryBar({ history, activeMove }: MoveHistoryBarProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (el) {
      el.scrollLeft = el.scrollWidth
    }
  }, [history.length, activeMove])

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 px-4 py-2.5 backdrop-blur-md">
      <div className="flex shrink-0 items-center gap-2 border-r border-slate-800 pr-3 text-xs font-semibold text-slate-300">
        <History className="h-4 w-4 text-cyan-400" />
        <span>Chuỗi bước xoay ({history.length})</span>
      </div>

      <div
        ref={scrollRef}
        className="flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5 scroll-smooth"
      >
        {history.length === 0 && !activeMove ? (
          <span className="text-xs text-slate-500 italic">
            Chưa có nước đi nào — bấm nút điều khiển, phím tắt (U, D, L, R, F, B) hoặc Scramble để bắt đầu.
          </span>
        ) : (
          <>
            {history.map((move, idx) => {
              const isPrime = move.endsWith("'")
              return (
                <span
                  key={`${idx}-${move}`}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${
                    isPrime
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                      : 'border-slate-700/80 bg-slate-800/90 text-slate-200'
                  }`}
                >
                  <span className="text-[10px] font-normal text-slate-500">{idx + 1}.</span>
                  {move}
                </span>
              )
            })}

            {activeMove && (
              <span className="inline-flex shrink-0 animate-pulse items-center gap-1 rounded-md border border-cyan-400/60 bg-cyan-500/20 px-2 py-0.5 font-mono text-xs font-bold text-cyan-200">
                <span className="text-[10px] font-normal text-cyan-400">{history.length + 1}.</span>
                {activeMove}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  )
}
