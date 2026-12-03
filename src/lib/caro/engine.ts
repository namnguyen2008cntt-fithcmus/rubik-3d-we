import { CARO_BOARD_SIZE } from './types'
import type { CaroBoard, CaroCoord, CaroPlacedMove, CaroWinningLine, RpsChoice } from './types'

const DIRECTIONS: ReadonlyArray<[number, number]> = [
  [0, 1],  // Ngang →
  [1, 0],  // Dọc ↓
  [1, 1],  // Chéo chính ↘
  [1, -1], // Chéo phụ ↙
]

export function createEmptyCaroBoard(): CaroBoard {
  return Array.from({ length: CARO_BOARD_SIZE }, () =>
    Array.from({ length: CARO_BOARD_SIZE }, () => null),
  )
}

export function cloneCaroBoard(board: CaroBoard): CaroBoard {
  return board.map((row) => [...row])
}

export function isValidCaroCoord(row: number, col: number): boolean {
  return (
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < CARO_BOARD_SIZE &&
    col >= 0 &&
    col < CARO_BOARD_SIZE
  )
}

export function countCaroStones(board: CaroBoard): {
  countX: number
  countO: number
  total: number
} {
  let countX = 0
  let countO = 0
  for (let r = 0; r < CARO_BOARD_SIZE; r++) {
    for (let c = 0; c < CARO_BOARD_SIZE; c++) {
      const cell = board[r]?.[c]
      if (cell === 'X') countX++
      else if (cell === 'O') countO++
    }
  }
  return { countX, countO, total: countX + countO }
}

export function isCaroBoardFull(board: CaroBoard): boolean {
  return countCaroStones(board).total >= CARO_BOARD_SIZE * CARO_BOARD_SIZE
}

/**
 * Kiểm tra đủ 5 quân X hoặc O liên tiếp theo hàng ngang, hàng dọc hoặc đường chéo.
 * Trả về danh sách các ô tạo thành đường thắng để vẽ đường gạch chiến thắng.
 */
export function findCaroWinningLine(board: CaroBoard): CaroWinningLine | null {
  for (let r = 0; r < CARO_BOARD_SIZE; r++) {
    for (let c = 0; c < CARO_BOARD_SIZE; c++) {
      const mark = board[r]?.[c]
      if (!mark) continue

      for (const [dr, dc] of DIRECTIONS) {
        const prevR = r - dr
        const prevC = c - dc
        if (isValidCaroCoord(prevR, prevC) && board[prevR][prevC] === mark) {
          // Đã thuộc về chuỗi bắt đầu từ ô trước đó
          continue
        }

        const cells: CaroCoord[] = [{ row: r, col: c }]
        let nr = r + dr
        let nc = c + dc
        while (isValidCaroCoord(nr, nc) && board[nr][nc] === mark) {
          cells.push({ row: nr, col: nc })
          nr += dr
          nc += dc
        }

        if (cells.length >= 5) {
          return {
            cells: cells.slice(0, 5),
            mark,
          }
        }
      }
    }
  }

  return null
}

/**
 * Phát hiện ô vừa được đánh mới nhất giữa 2 trạng thái bàn cờ (phục vụ hiệu ứng cánh tay cầm bút vẽ Realtime)
 */
export function diffLastPlacedCell(
  prevBoard: CaroBoard | null,
  nextBoard: CaroBoard,
): CaroPlacedMove | null {
  let found: CaroPlacedMove | null = null
  let diffCount = 0

  for (let r = 0; r < CARO_BOARD_SIZE; r++) {
    for (let c = 0; c < CARO_BOARD_SIZE; c++) {
      const before = prevBoard ? prevBoard[r]?.[c] ?? null : null
      const after = nextBoard[r]?.[c] ?? null
      if (before === null && (after === 'X' || after === 'O')) {
        found = { row: r, col: c, mark: after }
        diffCount++
      }
    }
  }

  return diffCount === 1 ? found : null
}

/**
 * Phân định thắng thua Oẳn tù tì (Kéo ✌️ - Búa ✊ - Bao 🖐️)
 */
export function resolveRpsWinner(
  choiceA: RpsChoice,
  choiceB: RpsChoice,
): 'a' | 'b' | 'draw' {
  if (choiceA === choiceB) return 'draw'
  if (
    (choiceA === 'scissors' && choiceB === 'paper') ||
    (choiceA === 'rock' && choiceB === 'scissors') ||
    (choiceA === 'paper' && choiceB === 'rock')
  ) {
    return 'a'
  }
  return 'b'
}

export const RPS_LABELS: Record<RpsChoice, { title: string; emoji: string; hint: string }> = {
  scissors: { title: 'Kéo', emoji: '✌️', hint: 'Thắng Bao' },
  rock: { title: 'Búa', emoji: '✊', hint: 'Thắng Kéo' },
  paper: { title: 'Bao', emoji: '🖐️', hint: 'Thắng Búa' },
}
