import { ArrowUpCircle, Crown, Sparkles, Trophy, X } from 'lucide-react'
import { formatTimerMs } from '../../../lib/cube'
import type { CubeSize } from '../../../lib/cube'

export interface CelebrationEventData {
  cubeSize: CubeSize
  timeMs: number
  moveCount: number
  isNewSr: boolean
  isNewPb: boolean
  leveledUp: boolean
  newLevel?: number
  xpEarned?: number
}

interface CelebrationBannerProps {
  data: CelebrationEventData | null
  onDismiss: () => void
}

export function CelebrationBanner({ data, onDismiss }: CelebrationBannerProps) {
  if (!data) return null

  const headline = data.isNewSr
    ? 'PHÁ KỶ LỤC SERVER (NEW SR)!'
    : data.isNewPb
      ? 'PHÁ KỶ LỤC CÁ NHÂN (NEW PB)!'
      : 'THĂNG CẤP LEVEL MỚI!'

  return (
    <div className="relative overflow-hidden rounded-2xl border border-amber-400 bg-gradient-to-r from-amber-50 via-[#FFFDF9] to-teal-50 px-4 py-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-amber-100 text-amber-700">
            {data.isNewSr ? (
              <Crown className="h-5 w-5" />
            ) : data.isNewPb ? (
              <Trophy className="h-5 w-5" />
            ) : (
              <ArrowUpCircle className="h-5 w-5 text-teal-600" />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-black tracking-wide text-amber-800 uppercase sm:text-sm">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                {headline}
              </span>
              {data.xpEarned !== undefined && data.xpEarned > 0 && (
                <span className="rounded-full border border-teal-400 bg-teal-600 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-white">
                  +{data.xpEarned} XP
                </span>
              )}
            </div>

            <p className="text-xs text-stone-700">
              Hoàn thành khối{' '}
              <strong className="text-teal-700">
                {data.cubeSize}×{data.cubeSize}
              </strong>{' '}
              trong{' '}
              <strong className="font-mono text-amber-700">{formatTimerMs(data.timeMs)}</strong> (
              {data.moveCount} bước)
              {data.leveledUp && data.newLevel ? (
                <>
                  {' '}
                  • Chúc mừng bạn đạt <strong className="text-teal-700">Level {data.newLevel}</strong>!
                </>
              ) : null}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          title="Đóng thông báo"
          className="rounded-lg p-1 text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
