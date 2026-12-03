import { Award, Crown, Shield, Sparkles, Swords } from 'lucide-react'
import { getRubikRankInfo } from '../lib/rank'
import type { RubikRankTierId } from '../lib/rank'

function RankTierIcon({ tierId, className }: { tierId: RubikRankTierId; className?: string }) {
  const cls = className ?? 'h-3.5 w-3.5 shrink-0'
  if (tierId === 'master') return <Crown className={cls} />
  if (tierId === 'pro') return <Sparkles className={cls} />
  if (tierId === 'semipro') return <Award className={cls} />
  if (tierId === 'amateur') return <Swords className={cls} />
  return <Shield className={cls} />
}

/** Huy hiệu Rank nhỏ gọn gắn cạnh tên người chơi (dùng chung cho Rubik & Cờ Caro) */
export function RubikRankPill({
  wins,
  showWins = false,
  size = 'sm',
  gamePrefix,
}: {
  wins: number | null | undefined
  showWins?: boolean
  size?: 'xs' | 'sm'
  gamePrefix?: string
}) {
  const info = getRubikRankInfo(wins)
  const sizeCls =
    size === 'xs'
      ? 'px-2 py-0.5 text-[10px] gap-1'
      : 'px-2.5 py-0.5 text-xs gap-1.5'

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border font-extrabold whitespace-nowrap ${sizeCls} ${info.badgeBgClass} ${info.badgeTextClass} ${info.badgeBorderClass}`}
    >
      <RankTierIcon
        tierId={info.id}
        className={size === 'xs' ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'}
      />
      <span>{gamePrefix ? `${gamePrefix}: ${info.name}` : info.name}</span>
      {showWins && <span className="opacity-80">• {info.wins} thắng</span>}
    </span>
  )
}

/** Thẻ hiển thị đầy đủ Huy hiệu Rank + Số trận thắng + Thanh tiến độ lên mốc Rank tiếp theo */
export function RubikRankProgressCard({
  wins,
  title = 'Cấp bậc Đấu Online 1v1',
  unitLabel = 'trận thắng 1v1',
  compact = false,
}: {
  wins: number | null | undefined
  title?: string
  unitLabel?: string
  compact?: boolean
}) {
  const info = getRubikRankInfo(wins)

  return (
    <div
      className={`flex flex-col gap-2 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] ${
        compact ? 'p-3' : 'p-4'
      } shadow-2xs`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold tracking-wide text-stone-600 uppercase">
          {title}
        </span>
        <RubikRankPill wins={info.wins} />
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <span className="font-mono text-xl font-black text-stone-800 sm:text-2xl">
            {info.wins}
          </span>
          <span className="text-xs font-semibold text-stone-500">{unitLabel}</span>
        </div>

        <span className="text-[11px] font-semibold text-stone-600">
          {info.isMaxRank ? (
            <strong className="text-amber-700">Đã đạt bậc cao nhất!</strong>
          ) : (
            <>
              Còn <strong className="text-amber-700">{info.winsNeededForNext}</strong> trận lên{' '}
              <strong className="text-stone-800">{info.nextRankName}</strong>
            </>
          )}
        </span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE2D3]">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${info.barGradientClass} transition-all duration-500`}
          style={{ width: `${info.progressPct}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-[10px] font-medium text-stone-500">
        <span>Mốc hiện tại: {info.minWins} thắng</span>
        <span>
          {info.nextMinWins !== null
            ? `Mốc tiếp theo: ${info.nextMinWins} thắng (${info.progressPct}%)`
            : 'Tuyển thủ 40+ thắng'}
        </span>
      </div>
    </div>
  )
}
