import type { CubeSize } from './types'

export interface FreeplaySolveRecord {
  id: string
  cubeSize: CubeSize
  timeMs: number
  moveCount: number
  scramble: string
  createdAt: string
}

export type SolvesByCubeSize = Record<CubeSize, FreeplaySolveRecord[]>

export interface FreeplayStatsSummary {
  totalSolves: number
  pbMs: number | null
  ao5Ms: number | null
  ao12Ms: number | null
}

const STORAGE_KEY = 'rubik3d_sprint3_solves_v1'

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** Định dạng đồng hồ bấm giờ chuẩn 00:00.00 (Phút:Giây.PhầnTrămGiây) */
export function formatTimerMs(ms: number): string {
  const totalCs = Math.floor(Math.max(0, ms) / 10)
  const cs = totalCs % 100
  const totalSeconds = Math.floor(totalCs / 100)
  const sec = totalSeconds % 60
  const min = Math.floor(totalSeconds / 60)
  return `${pad2(min)}:${pad2(sec)}.${pad2(cs)}`
}

/**
 * Tính trung bình chuẩn WCA (Ao5 / Ao12):
 * Lấy N lượt giải gần nhất (mảng đầu vào xếp mới nhất ở đầu), bỏ 1 lượt nhanh nhất và 1 lượt chậm nhất, tính trung bình N-2 lượt còn lại.
 */
export function computeTrimmedAverage(
  solvesNewestFirst: FreeplaySolveRecord[],
  windowSize: 5 | 12,
): number | null {
  if (solvesNewestFirst.length < windowSize) return null
  const recent = solvesNewestFirst.slice(0, windowSize).map((s) => s.timeMs)
  recent.sort((a, b) => a - b)
  let sum = 0
  for (let i = 1; i < windowSize - 1; i++) {
    sum += recent[i]
  }
  return Math.round(sum / (windowSize - 2))
}

export function computeFreeplayStats(
  solvesNewestFirst: FreeplaySolveRecord[],
): FreeplayStatsSummary {
  if (solvesNewestFirst.length === 0) {
    return {
      totalSolves: 0,
      pbMs: null,
      ao5Ms: null,
      ao12Ms: null,
    }
  }

  let pb = Infinity
  for (const s of solvesNewestFirst) {
    if (s.timeMs < pb) pb = s.timeMs
  }

  return {
    totalSolves: solvesNewestFirst.length,
    pbMs: pb,
    ao5Ms: computeTrimmedAverage(solvesNewestFirst, 5),
    ao12Ms: computeTrimmedAverage(solvesNewestFirst, 12),
  }
}

export function loadSolvesFromStorage(): SolvesByCubeSize {
  const empty: SolvesByCubeSize = { 2: [], 3: [], 4: [] }
  if (typeof window === 'undefined') return empty

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty
    const parsed = JSON.parse(raw) as Partial<SolvesByCubeSize>
    return {
      2: Array.isArray(parsed[2]) ? parsed[2] : [],
      3: Array.isArray(parsed[3]) ? parsed[3] : [],
      4: Array.isArray(parsed[4]) ? parsed[4] : [],
    }
  } catch {
    return empty
  }
}

export function saveSolvesToStorage(data: SolvesByCubeSize): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Bỏ qua nếu bộ nhớ trình duyệt bị khóa ở chế độ ẩn danh đặc biệt
  }
}
