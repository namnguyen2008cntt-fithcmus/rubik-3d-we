import { SUDOKU_DIFFICULTY_META } from './types'
import type { SudokuDifficulty, SudokuGrid, SudokuNotesGrid, SudokuPuzzleData } from './types'

const ALL_DIGITS_MASK = 0x3fe // Các bit 1..9 bật: (1<<1) | ... | (1<<9) = 1022

export function createEmptySudokuGrid(): SudokuGrid {
  return Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => 0))
}

export function cloneSudokuGrid(grid: SudokuGrid): SudokuGrid {
  return grid.map((row) => [...row])
}

export function createEmptyNotesGrid(): SudokuNotesGrid {
  return Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => 0))
}

export function cloneNotesGrid(notes: SudokuNotesGrid): SudokuNotesGrid {
  return notes.map((row) => [...row])
}

export function hasNoteDigit(mask: number, digit: number): boolean {
  return (mask & (1 << digit)) !== 0
}

export function toggleNoteDigit(mask: number, digit: number): number {
  return mask ^ (1 << digit)
}

/**
 * Khi điền chính thức chữ số `digit` vào ô `(row, col)`, tự động xóa số nháp trùng
 * ở cùng hàng, cùng cột và cùng vùng 3x3 (đồng thời xóa nháp ngay tại ô đó).
 */
export function clearPeerNotes(
  notes: SudokuNotesGrid,
  row: number,
  col: number,
  digit: number,
): SudokuNotesGrid {
  const next = cloneNotesGrid(notes)
  const clearBit = ~(1 << digit)

  next[row][col] = 0

  for (let i = 0; i < 9; i++) {
    next[row][i] &= clearBit
    next[i][col] &= clearBit
  }

  const boxRowStart = Math.floor(row / 3) * 3
  const boxColStart = Math.floor(col / 3) * 3
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      next[boxRowStart + dr][boxColStart + dc] &= clearBit
    }
  }

  return next
}

function boxIndex(r: number, c: number): number {
  return Math.floor(r / 3) * 3 + Math.floor(c / 3)
}

function popcount9(mask: number): number {
  let count = 0
  let m = mask
  while (m) {
    m &= m - 1
    count++
  }
  return count
}

function shuffleArray<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

/**
 * Đếm số nghiệm của bảng Sudoku 9x9 bằng Backtracking kết hợp MRV (chọn ô ít ứng viên nhất) và Bitmask.
 * Dừng sớm ngay khi tìm thấy `limit` nghiệm (mặc định `limit = 2` để kiểm tra tính duy nhất nghiệm cực nhanh < 0.05ms).
 */
export function countSudokuSolutions(grid: SudokuGrid, limit = 2): number {
  const rowMask = new Int32Array(9)
  const colMask = new Int32Array(9)
  const boxMask = new Int32Array(9)
  const board = new Int8Array(81)

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = grid[r][c]
      board[r * 9 + c] = val
      if (val >= 1 && val <= 9) {
        const bit = 1 << val
        const b = boxIndex(r, c)
        if ((rowMask[r] & bit) !== 0 || (colMask[c] & bit) !== 0 || (boxMask[b] & bit) !== 0) {
          return 0
        }
        rowMask[r] |= bit
        colMask[c] |= bit
        boxMask[b] |= bit
      }
    }
  }

  let solutions = 0

  const dfs = (): void => {
    if (solutions >= limit) return

    let bestIdx = -1
    let bestAvail = 0
    let bestCount = 10

    for (let idx = 0; idx < 81; idx++) {
      if (board[idx] !== 0) continue
      const r = Math.floor(idx / 9)
      const c = idx % 9
      const b = boxIndex(r, c)
      const avail = ALL_DIGITS_MASK & ~(rowMask[r] | colMask[c] | boxMask[b])
      if (avail === 0) return // Nhánh cụt không thể điền

      const cnt = popcount9(avail)
      if (cnt < bestCount) {
        bestCount = cnt
        bestIdx = idx
        bestAvail = avail
        if (cnt === 1) break
      }
    }

    // Không còn ô trống -> tìm thấy 1 nghiệm hợp lệ
    if (bestIdx === -1) {
      solutions++
      return
    }

    const r = Math.floor(bestIdx / 9)
    const c = bestIdx % 9
    const b = boxIndex(r, c)

    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d
      if ((bestAvail & bit) === 0) continue

      board[bestIdx] = d
      rowMask[r] |= bit
      colMask[c] |= bit
      boxMask[b] |= bit

      dfs()

      board[bestIdx] = 0
      rowMask[r] &= ~bit
      colMask[c] &= ~bit
      boxMask[b] &= ~bit

      if (solutions >= limit) return
    }
  }

  dfs()
  return solutions
}

/**
 * Sinh ngẫu nhiên một bảng Sudoku 9x9 hoàn chỉnh hợp lệ 100% bằng Backtracking.
 */
function generateFullSolvedBoard(): SudokuGrid {
  const grid = createEmptySudokuGrid()
  const rowMask = new Int32Array(9)
  const colMask = new Int32Array(9)
  const boxMask = new Int32Array(9)

  const fillCell = (idx: number): boolean => {
    if (idx >= 81) return true

    const r = Math.floor(idx / 9)
    const c = idx % 9
    const b = boxIndex(r, c)
    const avail = ALL_DIGITS_MASK & ~(rowMask[r] | colMask[c] | boxMask[b])
    if (avail === 0) return false

    const candidates: number[] = []
    for (let d = 1; d <= 9; d++) {
      if ((avail & (1 << d)) !== 0) candidates.push(d)
    }
    shuffleArray(candidates)

    for (const d of candidates) {
      const bit = 1 << d
      grid[r][c] = d
      rowMask[r] |= bit
      colMask[c] |= bit
      boxMask[b] |= bit

      if (fillCell(idx + 1)) return true

      grid[r][c] = 0
      rowMask[r] &= ~bit
      colMask[c] &= ~bit
      boxMask[b] &= ~bit
    }

    return false
  }

  fillCell(0)
  return grid
}

/**
 * Sinh đề Sudoku 9x9 theo độ khó (`easy` | `medium` | `hard`) đảm bảo DUY NHẤT 1 NGHIỆM:
 * - Dễ: 36 – 40 ô cho sẵn
 * - Trung bình: 30 – 33 ô cho sẵn
 * - Khó: 24 – 27 ô cho sẵn
 */
export function generateSudokuPuzzle(difficulty: SudokuDifficulty): SudokuPuzzleData {
  const config = SUDOKU_DIFFICULTY_META[difficulty]
  const targetClues =
    config.minClues + Math.floor(Math.random() * (config.maxClues - config.minClues + 1))

  let bestResult: SudokuPuzzleData | null = null
  let bestDistance = Infinity

  const maxAttempts = difficulty === 'hard' ? 6 : 2

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const solution = generateFullSolvedBoard()
    const puzzle = cloneSudokuGrid(solution)

    const positions = shuffleArray(Array.from({ length: 81 }, (_, i) => i))
    let givenCount = 81

    for (const pos of positions) {
      if (givenCount <= targetClues) break

      const r = Math.floor(pos / 9)
      const c = pos % 9
      const backup = puzzle[r][c]
      if (backup === 0) continue

      puzzle[r][c] = 0

      // Bắt buộc kiểm tra vẫn còn đúng duy nhất 1 nghiệm sau khi đục lỗ
      if (countSudokuSolutions(puzzle, 2) === 1) {
        givenCount--
      } else {
        puzzle[r][c] = backup
      }
    }

    const candidateData: SudokuPuzzleData = {
      puzzle,
      solution,
      difficulty,
      givenCount,
    }

    if (givenCount >= config.minClues && givenCount <= config.maxClues) {
      return candidateData
    }

    const dist = Math.abs(givenCount - targetClues)
    if (dist < bestDistance) {
      bestDistance = dist
      bestResult = candidateData
    }
  }

  return bestResult!
}

/**
 * Tìm tất cả tọa độ `"r:c"` đang vi phạm trùng số trên cùng hàng, cột, vùng 3x3 hoặc khác đáp án duy nhất.
 */
export function findInvalidSudokuCells(
  values: SudokuGrid,
  solution: SudokuGrid,
): Set<string> {
  const invalid = new Set<string>()

  // 1. Đánh dấu mọi ô người chơi điền sai so với nghiệm duy nhất
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = values[r][c]
      if (val !== 0 && val !== solution[r][c]) {
        invalid.add(`${r}:${c}`)
      }
    }
  }

  // 2. Đánh dấu các cặp ô trùng số trực tiếp trên cùng hàng / cột / vùng 3x3 để người chơi nhìn thấy ngay lý do trùng
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = values[r][c]
      if (val === 0) continue

      for (let k = 0; k < 9; k++) {
        if (k !== c && values[r][k] === val) {
          invalid.add(`${r}:${c}`)
          invalid.add(`${r}:${k}`)
        }
        if (k !== r && values[k][c] === val) {
          invalid.add(`${r}:${c}`)
          invalid.add(`${k}:${c}`)
        }
      }

      const br = Math.floor(r / 3) * 3
      const bc = Math.floor(c / 3) * 3
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const nr = br + dr
          const nc = bc + dc
          if ((nr !== r || nc !== c) && values[nr][nc] === val) {
            invalid.add(`${r}:${c}`)
            invalid.add(`${nr}:${nc}`)
          }
        }
      }
    }
  }

  return invalid
}

/**
 * Kiểm tra đã điền đúng trọn vẹn 81/81 ô của bảng Sudoku chưa
 */
export function isSudokuCompletelySolved(
  values: SudokuGrid,
  solution: SudokuGrid,
): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (values[r][c] === 0 || values[r][c] !== solution[r][c]) {
        return false
      }
    }
  }
  return true
}
