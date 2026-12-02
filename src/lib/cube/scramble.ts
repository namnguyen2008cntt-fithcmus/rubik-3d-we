import { WCA_SCRAMBLE_LENGTH } from './constants'
import type { CubeSize, FaceName, MoveNotation } from './types'

const FACES_3X3: FaceName[] = ['U', 'D', 'L', 'R', 'F', 'B']
// Chuẩn WCA cho 2x2 chỉ cần dùng U, R, F (tránh xoay trùng đối xứng toàn khối)
const FACES_2X2: FaceName[] = ['U', 'R', 'F']

// Tập gốc nước đi chuẩn WCA cho 4x4 (6 mặt ngoài + 3 mặt rộng Rw, Uw, Fw tránh trùng lặp đối xứng)
const BASES_4X4 = ['U', 'D', 'L', 'R', 'F', 'B', 'Uw', 'Rw', 'Fw'] as const

const AXIS_OF_BASE: Record<string, 'x' | 'y' | 'z'> = {
  U: 'y',
  D: 'y',
  Uw: 'y',
  Dw: 'y',
  L: 'x',
  R: 'x',
  Lw: 'x',
  Rw: 'x',
  F: 'z',
  B: 'z',
  Fw: 'z',
  Bw: 'z',
}

const SUFFIXES = ['', "'", '2'] as const

/**
 * Sinh chuỗi Scramble chuẩn WCA theo từng kích thước khối:
 * - 2x2: 11 bước
 * - 3x3: 20 bước
 * - 4x4: 40 bước (bao gồm cả lớp rộng Uw, Rw, Fw)
 */
export function generateScrambleMoves(size: CubeSize = 3, customLength?: number): MoveNotation[] {
  const length = customLength ?? WCA_SCRAMBLE_LENGTH[size]
  const result: MoveNotation[] = []

  const pool: readonly string[] =
    size === 2 ? FACES_2X2 : size === 4 ? BASES_4X4 : FACES_3X3

  let prevBase: string | null = null
  let prevAxis: 'x' | 'y' | 'z' | null = null
  let sameAxisStreak = 0

  for (let i = 0; i < length; i++) {
    const candidates = pool.filter((base) => {
      if (base === prevBase) return false
      const axis = AXIS_OF_BASE[base]
      // Không cho phép quá 2 nước liên tiếp trên cùng 1 trục song song (tránh R L R hoặc R Rw R)
      if (axis === prevAxis && sameAxisStreak >= 2) return false
      return true
    })

    const chosenBase = candidates[Math.floor(Math.random() * candidates.length)]
    const suffix = SUFFIXES[Math.floor(Math.random() * SUFFIXES.length)]
    const move = `${chosenBase}${suffix}` as MoveNotation

    const chosenAxis = AXIS_OF_BASE[chosenBase]
    if (chosenAxis === prevAxis) {
      sameAxisStreak++
    } else {
      prevAxis = chosenAxis
      sameAxisStreak = 1
    }
    prevBase = chosenBase
    result.push(move)
  }

  return result
}
