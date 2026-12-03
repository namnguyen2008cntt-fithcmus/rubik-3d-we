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
    <div className="flex items-center gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] px-4 py-2.5 shadow-xs">
      <div className="flex shrink-0 items-center gap-2 border-r border-[#E6DFD3] pr-3 text-xs font-bold text-stone-700">
        <History className="h-4 w-4 text-amber-600" />
        <span>Chuỗi bước xoay ({history.length})</span>
      </div>

      <div
        ref={scrollRef}
        className="flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5 scroll-smooth"
      >
        {history.length === 0 && !activeMove ? (
          <span className="text-xs text-stone-500 italic">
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
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-[#E6DFD3] bg-[#F5EFE6] text-stone-800'
                  }`}
                >
                  <span className="text-[10px] font-normal text-stone-500">{idx + 1}.</span>
                  {move}
                </span>
              )
            })}

            {activeMove && (
              <span className="inline-flex shrink-0 animate-pulse items-center gap-1 rounded-md border border-teal-400 bg-teal-50 px-2 py-0.5 font-mono text-xs font-bold text-teal-800">
                <span className="text-[10px] font-normal text-teal-600">{history.length + 1}.</span>
                {activeMove}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  )
}
