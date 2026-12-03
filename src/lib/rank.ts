/**
 * Hệ thống Rank tích lũy cho chế độ Đấu Online 1v1 Rubik dựa trên tổng số trận thắng (`rubik_wins` trong bảng `profiles`).
 * - 0 - 9 trận thắng   : Tập sự (xám đá dịu - stone)
 * - 10 - 19 trận thắng : Nghiệp dư (xanh ngọc - teal)
 * - 20 - 29 trận thắng : Bán chuyên (xanh dương - sky)
 * - 30 - 39 trận thắng : Chuyên nghiệp (tím - purple)
 * - 40+ trận thắng     : Tuyển thủ (vàng cam vương miện - amber)
 */

export type RubikRankTierId = 'trainee' | 'amateur' | 'semipro' | 'pro' | 'master'

export interface RubikRankInfo {
  id: RubikRankTierId
  name: string
  wins: number
  minWins: number
  nextMinWins: number | null
  nextRankName: string | null
  winsNeededForNext: number
  progressPct: number
  isMaxRank: boolean
  /** Các lớp màu Tailwind hài hòa với nền Trắng Be ấm áp (#FAF7F2 / #FFFDF9) */
  badgeBgClass: string
  badgeTextClass: string
  badgeBorderClass: string
  barGradientClass: string
}

interface RankThresholdSpec {
  id: RubikRankTierId
  name: string
  minWins: number
  nextMinWins: number | null
  nextRankName: string | null
  badgeBgClass: string
  badgeTextClass: string
  badgeBorderClass: string
  barGradientClass: string
}

export const RUBIK_RANK_TIERS: ReadonlyArray<RankThresholdSpec> = [
  {
    id: 'trainee',
    name: 'Tập sự',
    minWins: 0,
    nextMinWins: 10,
    nextRankName: 'Nghiệp dư',
    badgeBgClass: 'bg-stone-100',
    badgeTextClass: 'text-stone-700',
    badgeBorderClass: 'border-stone-300',
    barGradientClass: 'from-stone-400 to-stone-600',
  },
  {
    id: 'amateur',
    name: 'Nghiệp dư',
    minWins: 10,
    nextMinWins: 20,
    nextRankName: 'Bán chuyên',
    badgeBgClass: 'bg-teal-50',
    badgeTextClass: 'text-teal-800',
    badgeBorderClass: 'border-teal-300',
    barGradientClass: 'from-teal-500 to-emerald-600',
  },
  {
    id: 'semipro',
    name: 'Bán chuyên',
    minWins: 20,
    nextMinWins: 30,
    nextRankName: 'Chuyên nghiệp',
    badgeBgClass: 'bg-sky-50',
    badgeTextClass: 'text-sky-800',
    badgeBorderClass: 'border-sky-300',
    barGradientClass: 'from-sky-500 to-blue-600',
  },
  {
    id: 'pro',
    name: 'Chuyên nghiệp',
    minWins: 30,
    nextMinWins: 40,
    nextRankName: 'Tuyển thủ',
    badgeBgClass: 'bg-purple-50',
    badgeTextClass: 'text-purple-800',
    badgeBorderClass: 'border-purple-300',
    barGradientClass: 'from-purple-500 to-fuchsia-600',
  },
  {
    id: 'master',
    name: 'Tuyển thủ',
    minWins: 40,
    nextMinWins: null,
    nextRankName: null,
    badgeBgClass: 'bg-amber-100/90',
    badgeTextClass: 'text-amber-900',
    badgeBorderClass: 'border-amber-400',
    barGradientClass: 'from-amber-500 via-orange-500 to-yellow-500',
  },
]

export function getRubikRankInfo(rawWins: number | null | undefined): RubikRankInfo {
  const wins = Number.isFinite(Number(rawWins)) ? Math.max(0, Math.floor(Number(rawWins))) : 0

  let spec = RUBIK_RANK_TIERS[0]
  for (const tier of RUBIK_RANK_TIERS) {
    if (wins >= tier.minWins) {
      spec = tier
    }
  }

  if (spec.nextMinWins === null) {
    return {
      id: spec.id,
      name: spec.name,
      wins,
      minWins: spec.minWins,
      nextMinWins: null,
      nextRankName: null,
      winsNeededForNext: 0,
      progressPct: 100,
      isMaxRank: true,
      badgeBgClass: spec.badgeBgClass,
      badgeTextClass: spec.badgeTextClass,
      badgeBorderClass: spec.badgeBorderClass,
      barGradientClass: spec.barGradientClass,
    }
  }

  const span = spec.nextMinWins - spec.minWins
  const into = wins - spec.minWins
  const pct = Math.min(100, Math.max(0, Math.round((into / span) * 100)))

  return {
    id: spec.id,
    name: spec.name,
    wins,
    minWins: spec.minWins,
    nextMinWins: spec.nextMinWins,
    nextRankName: spec.nextRankName,
    winsNeededForNext: Math.max(0, spec.nextMinWins - wins),
    progressPct: pct,
    isMaxRank: false,
    badgeBgClass: spec.badgeBgClass,
    badgeTextClass: spec.badgeTextClass,
    badgeBorderClass: spec.badgeBorderClass,
    barGradientClass: spec.barGradientClass,
  }
}
