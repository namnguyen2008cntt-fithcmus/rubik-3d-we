import type { SudokuDifficulty } from './types'

const SUDOKU_LOCAL_STORAGE_KEY = 'gamehub_sudoku_guest_stats_v1'

export interface LocalSudokuStats {
  pbByDifficulty: Record<SudokuDifficulty, number | null>
  totalSolved: number
}

const DEFAULT_LOCAL_STATS: LocalSudokuStats = {
  pbByDifficulty: {
    easy: null,
    medium: null,
    hard: null,
  },
  totalSolved: 0,
}

export function loadLocalSudokuStats(): LocalSudokuStats {
  if (typeof window === 'undefined') {
    return {
      pbByDifficulty: { ...DEFAULT_LOCAL_STATS.pbByDifficulty },
      totalSolved: 0,
    }
  }

  try {
    const raw = window.localStorage.getItem(SUDOKU_LOCAL_STORAGE_KEY)
    if (!raw) {
      return {
        pbByDifficulty: { ...DEFAULT_LOCAL_STATS.pbByDifficulty },
        totalSolved: 0,
      }
    }

    const parsed = JSON.parse(raw) as Partial<LocalSudokuStats>
    const pb = parsed.pbByDifficulty ?? ({} as Record<string, unknown>)

    const parseMs = (v: unknown): number | null =>
      typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : null

    return {
      pbByDifficulty: {
        easy: parseMs(pb.easy),
        medium: parseMs(pb.medium),
        hard: parseMs(pb.hard),
      },
      totalSolved:
        typeof parsed.totalSolved === 'number' && Number.isFinite(parsed.totalSolved)
          ? Math.max(0, Math.floor(parsed.totalSolved))
          : 0,
    }
  } catch {
    return {
      pbByDifficulty: { ...DEFAULT_LOCAL_STATS.pbByDifficulty },
      totalSolved: 0,
    }
  }
}

export function recordLocalSudokuSolve(
  difficulty: SudokuDifficulty,
  timeMs: number,
): { updated: LocalSudokuStats; isNewLocalPb: boolean } {
  const current = loadLocalSudokuStats()
  const roundedMs = Math.max(100, Math.round(timeMs))
  const prevPb = current.pbByDifficulty[difficulty]
  const isNewLocalPb = prevPb === null || roundedMs < prevPb

  const updated: LocalSudokuStats = {
    pbByDifficulty: {
      ...current.pbByDifficulty,
      [difficulty]: isNewLocalPb ? roundedMs : prevPb,
    },
    totalSolved: current.totalSolved + 1,
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SUDOKU_LOCAL_STORAGE_KEY, JSON.stringify(updated))
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  return { updated, isNewLocalPb }
}
