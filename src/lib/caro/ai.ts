import { isValidCaroCoord } from './engine'
import { CARO_BOARD_SIZE } from './types'
import type { CaroAiDifficulty, CaroBoard, CaroCoord, CaroMark } from './types'

const AXES: ReadonlyArray<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
]

interface LinePatternStats {
  five: number
  openFour: number
  closedFour: number
  openThree: number
  closedThree: number
  openTwo: number
  score: number
}

/**
 * Thu thập danh sách các ô trống nằm trong bán kính 2 ô quanh các quân cờ đã đánh.
 * Nếu bàn cờ hoàn toàn trống, trả về khu vực trung tâm (7, 7).
 */
function generateCandidateCells(board: CaroBoard): CaroCoord[] {
  const visited = new Uint8Array(CARO_BOARD_SIZE * CARO_BOARD_SIZE)
  const candidates: CaroCoord[] = []
  let hasAnyStone = false

  for (let r = 0; r < CARO_BOARD_SIZE; r++) {
    for (let c = 0; c < CARO_BOARD_SIZE; c++) {
      if (board[r][c] !== null) {
        hasAnyStone = true
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const nr = r + dr
            const nc = c + dc
            if (isValidCaroCoord(nr, nc) && board[nr][nc] === null) {
              const idx = nr * CARO_BOARD_SIZE + nc
              if (!visited[idx]) {
                visited[idx] = 1
                candidates.push({ row: nr, col: nc })
              }
            }
          }
        }
      }
    }
  }

  if (!hasAnyStone) {
    return [{ row: 7, col: 7 }]
  }

  return candidates
}

/**
 * Đánh giá mẫu hình 1 hướng đi qua (r, c) khi giả định đặt quân `mark` vào ô (r, c).
 * Nhận diện cả chuỗi liền nhau lẫn chuỗi hở 1 mắt (ví dụ XX_X, X_XX, _XX_X_).
 */
function evaluateSingleDirection(
  board: CaroBoard,
  r: number,
  c: number,
  dr: number,
  dc: number,
  mark: CaroMark,
): {
  five: boolean
  openFour: boolean
  closedFour: boolean
  openThree: boolean
  closedThree: boolean
  openTwo: boolean
} {
  // Quét cửa sổ 9 ô [-4..+4] quanh (r, c): 'M' = quân mình, '.' = trống, 'B' = bị chặn (biên hoặc đối phương)
  let line = ''
  for (let k = -4; k <= 4; k++) {
    if (k === 0) {
      line += 'M'
      continue
    }
    const nr = r + k * dr
    const nc = c + k * dc
    if (!isValidCaroCoord(nr, nc)) {
      line += 'B'
    } else {
      const cell = board[nr][nc]
      if (cell === mark) line += 'M'
      else if (cell === null) line += '.'
      else line += 'B'
    }
  }

  if (line.includes('MMMMM')) {
    return {
      five: true,
      openFour: false,
      closedFour: false,
      openThree: false,
      closedThree: false,
      openTwo: false,
    }
  }

  const openFour = line.includes('.MMMM.')

  const closedFour =
    !openFour &&
    (line.includes('BMMMM.') ||
      line.includes('.MMMMB') ||
      line.includes('MMM.M') ||
      line.includes('M.MMM') ||
      line.includes('MM.MM'))

  const openThree =
    !openFour &&
    !closedFour &&
    (line.includes('.MMM..') ||
      line.includes('..MMM.') ||
      line.includes('.MM.M.') ||
      line.includes('.M.MM.'))

  const closedThree =
    !openFour &&
    !closedFour &&
    !openThree &&
    (line.includes('BMMM..') ||
      line.includes('..MMMB') ||
      line.includes('BMM.M.') ||
      line.includes('.M.MMB') ||
      line.includes('BM.MM.') ||
      line.includes('.MM.MB') ||
      line.includes('M.M.M'))

  const openTwo =
    !openFour &&
    !closedFour &&
    !openThree &&
    !closedThree &&
    (line.includes('..MM..') || line.includes('.M.M.') || line.includes('.MM..') || line.includes('..MM.'))

  return { five: false, openFour, closedFour, openThree, closedThree, openTwo }
}

/**
 * Đánh giá sức mạnh chiến thuật khi đặt `mark` tại (r, c), bao gồm nhận diện NƯỚC ĐÔI (4+3, 4+4, 3+3 mở).
 */
function evaluateMoveForMark(
  board: CaroBoard,
  r: number,
  c: number,
  mark: CaroMark,
): LinePatternStats {
  let five = 0
  let openFour = 0
  let closedFour = 0
  let openThree = 0
  let closedThree = 0
  let openTwo = 0

  for (const [dr, dc] of AXES) {
    const res = evaluateSingleDirection(board, r, c, dr, dc, mark)
    if (res.five) five++
    if (res.openFour) openFour++
    if (res.closedFour) closedFour++
    if (res.openThree) openThree++
    if (res.closedThree) closedThree++
    if (res.openTwo) openTwo++
  }

  let score =
    five * 20_000_000 +
    openFour * 1_600_000 +
    closedFour * 145_000 +
    openThree * 46_000 +
    closedThree * 4_200 +
    openTwo * 950

  // Cộng điểm đột biến cho các thế NƯỚC ĐÔI không thể đỡ (Forks: Đôi 4, 4 + 3 mở, Đôi 3 mở)
  if (closedFour >= 2) {
    score += 1_400_000
  } else if (closedFour >= 1 && openThree >= 1) {
    score += 1_150_000
  } else if (openThree >= 2) {
    score += 780_000
  }

  // Điểm ưu tiên kiểm soát khu vực trung tâm bàn cờ (7, 7)
  const centerBonus = (14 - (Math.abs(r - 7) + Math.abs(c - 7))) * 18
  score += centerBonus

  return { five, openFour, closedFour, openThree, closedThree, openTwo, score }
}

/**
 * Lựa chọn nước đi cho Máy (PvE) theo độ khó:
 * - `easy`: Đánh tự nhiên kết hợp chặn 3 - 4 cơ bản, có độ ngẫu nhiên nhẹ thân thiện cho người mới.
 * - `hard`: Nhận diện nước đôi (3-3 mở, 4-3), chặn 4 mở / 4 hở mắt, tạo 3 mở phản công sắc bén + nhìn trước 2 ply (< 15ms).
 */
export function chooseCaroAiMove(
  board: CaroBoard,
  aiMark: CaroMark,
  difficulty: CaroAiDifficulty,
): CaroCoord {
  const humanMark: CaroMark = aiMark === 'X' ? 'O' : 'X'
  const candidates = generateCandidateCells(board)

  if (candidates.length === 1) {
    return candidates[0]
  }

  // Chế độ DỄ: Chặn 3-4 cơ bản + chọn ngẫu nhiên có trọng số trong vùng lân cận
  if (difficulty === 'easy') {
    const scoredEasy = candidates.map((cell) => {
      const atk = evaluateMoveForMark(board, cell.row, cell.col, aiMark)
      const def = evaluateMoveForMark(board, cell.row, cell.col, humanMark)

      // Luôn dứt điểm nếu có 5 quân thẳng hàng ngay trước mắt
      if (atk.five > 0) {
        return { cell, priority: 50_000_000 }
      }
      // Chặn 4 nguy hiểm (~88% nhận ra)
      if (def.five > 0 && Math.random() < 0.88) {
        return { cell, priority: 25_000_000 }
      }
      // Chặn 3 mở cơ bản (~62% nhận ra)
      if ((def.openFour > 0 || def.openThree > 0) && Math.random() < 0.62) {
        return { cell, priority: 900_000 + def.score * 0.5 }
      }

      const jitter = Math.random() * 4_500
      return {
        cell,
        priority: atk.score * 0.55 + def.score * 0.45 + jitter,
      }
    })

    scoredEasy.sort((a, b) => b.priority - a.priority)
    const topPool = scoredEasy.slice(0, Math.min(4, scoredEasy.length))
    // Nếu có nước bắt buộc chặn / thắng lớn thì đánh ngay, ngược lại bốc trong nhóm đầu
    if (topPool[0].priority >= 850_000) {
      return topPool[0].cell
    }
    const pickIdx = Math.floor(Math.random() * topPool.length)
    return topPool[pickIdx].cell
  }

  // Chế độ KHÓ: Đánh giá chiến thuật chuyên sâu + Nhìn trước phản đòn 2 bước (2-ply) siêu tốc
  const evaluated = candidates.map((cell) => {
    const atk = evaluateMoveForMark(board, cell.row, cell.col, aiMark)
    const def = evaluateMoveForMark(board, cell.row, cell.col, humanMark)

    // Ưu tiên tuyệt đối: Thắng 5 ngay > Chặn đối thủ thắng 5 ngay > Tạo 4 mở tất thắng > Chặn đối thủ tạo 4 mở / nước đôi
    let combined = atk.score * 1.08 + def.score * 1.02
    if (atk.five > 0) combined += 100_000_000
    else if (def.five > 0) combined += 60_000_000
    else if (atk.openFour > 0) combined += 25_000_000
    else if (def.openFour > 0) combined += 18_000_000

    return { cell, atk, def, combined }
  })

  evaluated.sort((a, b) => b.combined - a.combined)

  // Nếu có nước thắng trực tiếp hoặc bắt buộc chặn 5 duy nhất, trả về ngay lập tức
  if (evaluated[0].atk.five > 0 || evaluated[0].def.five > 0) {
    return evaluated[0].cell
  }

  // Duyệt 2-ply trên Top 10 ứng viên sáng giá nhất (chạy trong < 10ms, không bao giờ gây đơ UI)
  const topCandidates = evaluated.slice(0, Math.min(10, evaluated.length))
  let bestMove = topCandidates[0].cell
  let bestNetValue = -Infinity

  for (const item of topCandidates) {
    const { row, col } = item.cell
    board[row][col] = aiMark

    // Tìm phản đòn nguy hiểm nhất của người chơi sau khi AI đặt quân tại (row, col)
    const oppReplies = generateCandidateCells(board)
    let worstOpponentThreat = 0

    for (let i = 0; i < oppReplies.length; i++) {
      const rep = oppReplies[i]
      const oppAtk = evaluateMoveForMark(board, rep.row, rep.col, humanMark)
      const oppDef = evaluateMoveForMark(board, rep.row, rep.col, aiMark)
      const replyPower = oppAtk.score * 1.12 + oppDef.score * 0.45
      if (replyPower > worstOpponentThreat) {
        worstOpponentThreat = replyPower
      }
    }

    board[row][col] = null

    const netValue = item.combined - worstOpponentThreat * 0.52
    if (netValue > bestNetValue) {
      bestNetValue = netValue
      bestMove = item.cell
    }
  }

  return bestMove
}
