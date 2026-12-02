import { FACE_DEFAULT_COLOR, FACE_ORDER } from './constants'
import { inferCubeSizeFromState } from './state54'
import type { CubeSize, CubeStateNxN, FaceName, StickerColor } from './types'

export const COLOR_VIETNAMESE_NAME: Record<StickerColor, string> = {
  W: 'Trắng',
  Y: 'Vàng',
  G: 'Xanh lá',
  B: 'Xanh dương',
  R: 'Đỏ',
  O: 'Cam',
}

export const FACE_VIETNAMESE_NAME: Record<FaceName, string> = {
  U: 'Trên (U)',
  D: 'Dưới (D)',
  F: 'Trước (F)',
  B: 'Sau (B)',
  R: 'Phải (R)',
  L: 'Trái (L)',
}

export interface ValidationResult {
  valid: boolean
  size: CubeSize
  expectedPerColor: number
  errors: string[]
  colorCounts: Record<StickerColor, number>
}

const ALL_COLORS: StickerColor[] = ['W', 'Y', 'G', 'B', 'R', 'O']

const OPPOSITE_COLOR: Record<StickerColor, StickerColor> = {
  W: 'Y',
  Y: 'W',
  G: 'B',
  B: 'G',
  R: 'O',
  O: 'R',
}

const CORNER_COLORS: ReadonlyArray<readonly [StickerColor, StickerColor, StickerColor]> = [
  ['W', 'R', 'G'], // URF
  ['W', 'G', 'O'], // UFL
  ['W', 'O', 'B'], // ULB
  ['W', 'B', 'R'], // UBR
  ['Y', 'G', 'R'], // DFR
  ['Y', 'O', 'G'], // DLF
  ['Y', 'B', 'O'], // DBL
  ['Y', 'R', 'B'], // DRB
]

function getCornerFaceletsForSize(
  size: CubeSize,
): ReadonlyArray<readonly [[FaceName, number], [FaceName, number], [FaceName, number]]> {
  const tl = 0
  const tr = size - 1
  const bl = size * (size - 1)
  const br = size * size - 1

  return [
    [
      ['U', br],
      ['R', tl],
      ['F', tr],
    ], // URF
    [
      ['U', bl],
      ['F', tl],
      ['L', tr],
    ], // UFL
    [
      ['U', tl],
      ['L', tl],
      ['B', tr],
    ], // ULB
    [
      ['U', tr],
      ['B', tl],
      ['R', tr],
    ], // UBR
    [
      ['D', tr],
      ['F', br],
      ['R', bl],
    ], // DFR
    [
      ['D', tl],
      ['L', br],
      ['F', bl],
    ], // DLF
    [
      ['D', bl],
      ['B', br],
      ['L', bl],
    ], // DBL
    [
      ['D', br],
      ['R', br],
      ['B', bl],
    ], // DRB
  ]
}

const EDGE_FACELETS_3X3: ReadonlyArray<readonly [[FaceName, number], [FaceName, number]]> = [
  [
    ['U', 5],
    ['R', 1],
  ],
  [
    ['U', 7],
    ['F', 1],
  ],
  [
    ['U', 3],
    ['L', 1],
  ],
  [
    ['U', 1],
    ['B', 1],
  ],
  [
    ['D', 5],
    ['R', 7],
  ],
  [
    ['D', 1],
    ['F', 7],
  ],
  [
    ['D', 3],
    ['L', 7],
  ],
  [
    ['D', 7],
    ['B', 7],
  ],
  [
    ['F', 5],
    ['R', 3],
  ],
  [
    ['F', 3],
    ['L', 5],
  ],
  [
    ['B', 5],
    ['L', 3],
  ],
  [
    ['B', 3],
    ['R', 5],
  ],
]

const EDGE_COLORS_3X3: ReadonlyArray<readonly [StickerColor, StickerColor]> = [
  ['W', 'R'],
  ['W', 'G'],
  ['W', 'O'],
  ['W', 'B'],
  ['Y', 'R'],
  ['Y', 'G'],
  ['Y', 'O'],
  ['Y', 'B'],
  ['G', 'R'],
  ['G', 'O'],
  ['B', 'O'],
  ['B', 'R'],
]

/**
 * 24 viên cạnh đơn (wings) của khối 4x4 theo thứ tự bất biến đối xứng chiều (chiral pair: [ô thứ nhất {1,7,14,8}, ô thứ hai {2,11,13,4}]).
 * Mỗi cặp màu không đối diện có hướng (c1, c2) xuất hiện đúng 1 lần duy nhất (6 × 4 = 24 cặp).
 */
export const WING_FACELETS_4X4: ReadonlyArray<readonly [[FaceName, number], [FaceName, number]]> = [
  // 8 wings quanh mặt U
  [
    ['U', 1],
    ['B', 2],
  ],
  [
    ['B', 1],
    ['U', 2],
  ],
  [
    ['U', 7],
    ['R', 2],
  ],
  [
    ['R', 1],
    ['U', 11],
  ],
  [
    ['U', 14],
    ['F', 2],
  ],
  [
    ['F', 1],
    ['U', 13],
  ],
  [
    ['U', 8],
    ['L', 2],
  ],
  [
    ['L', 1],
    ['U', 4],
  ],
  // 8 wings quanh mặt D
  [
    ['D', 1],
    ['F', 13],
  ],
  [
    ['F', 14],
    ['D', 2],
  ],
  [
    ['D', 7],
    ['R', 13],
  ],
  [
    ['R', 14],
    ['D', 11],
  ],
  [
    ['D', 14],
    ['B', 13],
  ],
  [
    ['B', 14],
    ['D', 13],
  ],
  [
    ['D', 8],
    ['L', 13],
  ],
  [
    ['L', 14],
    ['D', 4],
  ],
  // 8 wings tầng xích đạo (FR, FL, BL, BR)
  [
    ['F', 7],
    ['R', 4],
  ],
  [
    ['R', 8],
    ['F', 11],
  ],
  [
    ['L', 7],
    ['F', 4],
  ],
  [
    ['F', 8],
    ['L', 11],
  ],
  [
    ['B', 7],
    ['L', 4],
  ],
  [
    ['L', 8],
    ['B', 11],
  ],
  [
    ['R', 7],
    ['B', 4],
  ],
  [
    ['B', 8],
    ['R', 11],
  ],
]

function permutationParity(perm: number[]): number {
  let inversions = 0
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) {
      if (perm[i] > perm[j]) {
        inversions++
      }
    }
  }
  return inversions % 2
}

function validate8Corners(
  state: CubeStateNxN,
  size: CubeSize,
  errors: string[],
): { cornerPerm: number[]; cornerTwistSum: number } {
  const cornerFacelets = getCornerFaceletsForSize(size)
  const cornerPerm: number[] = new Array<number>(8).fill(-1)
  const cornerUsed = new Set<number>()
  let cornerTwistSum = 0

  for (let i = 0; i < 8; i++) {
    const [[f0, idx0], [f1, idx1], [f2, idx2]] = cornerFacelets[i]
    const observed: [StickerColor, StickerColor, StickerColor] = [
      state[f0][idx0],
      state[f1][idx1],
      state[f2][idx2],
    ]

    let matchedCorner = -1
    let twist = 0

    for (let j = 0; j < 8; j++) {
      const target = CORNER_COLORS[j]
      for (let ori = 0; ori < 3; ori++) {
        if (
          observed[ori] === target[0] &&
          observed[(ori + 1) % 3] === target[1] &&
          observed[(ori + 2) % 3] === target[2]
        ) {
          matchedCorner = j
          twist = ori
          break
        }
      }
      if (matchedCorner !== -1) break
    }

    if (matchedCorner === -1) {
      errors.push(
        `Viên góc tại giao điểm ${FACE_VIETNAMESE_NAME[f0]} – ${FACE_VIETNAMESE_NAME[f1]} – ${FACE_VIETNAMESE_NAME[f2]} có tổ hợp màu sai hoặc ngược chiều vật lý (${COLOR_VIETNAMESE_NAME[observed[0]]} – ${COLOR_VIETNAMESE_NAME[observed[1]]} – ${COLOR_VIETNAMESE_NAME[observed[2]]}).`,
      )
    } else if (cornerUsed.has(matchedCorner)) {
      const [cc0, cc1, cc2] = CORNER_COLORS[matchedCorner]
      errors.push(
        `Viên góc ${COLOR_VIETNAMESE_NAME[cc0]} – ${COLOR_VIETNAMESE_NAME[cc1]} – ${COLOR_VIETNAMESE_NAME[cc2]} bị lặp lại nhiều hơn 1 lần.`,
      )
    } else {
      cornerUsed.add(matchedCorner)
      cornerPerm[i] = matchedCorner
      cornerTwistSum += twist
    }
  }

  return { cornerPerm, cornerTwistSum }
}

/**
 * Kiểm tra toàn diện tính hợp lệ vật lý & toán học cho cả 3 kích thước khối: 2x2 (24 ô), 3x3 (54 ô), và 4x4 (96 ô).
 */
export function validateCubeStateNxN(state: CubeStateNxN): ValidationResult {
  const size = inferCubeSizeFromState(state)
  const expectedPerColor = size * size
  const errors: string[] = []

  const colorCounts: Record<StickerColor, number> = {
    W: 0,
    Y: 0,
    G: 0,
    B: 0,
    R: 0,
    O: 0,
  }

  for (const face of FACE_ORDER) {
    for (const c of state[face]) {
      colorCounts[c] = (colorCounts[c] ?? 0) + 1
    }
  }

  // Với khối 3x3: kiểm tra 6 viên tâm cố định
  if (size === 3) {
    for (const face of FACE_ORDER) {
      const expected = FACE_DEFAULT_COLOR[face]
      const actual = state[face][4]
      if (actual !== expected) {
        errors.push(
          `Viên tâm mặt ${FACE_VIETNAMESE_NAME[face]} phải là màu ${COLOR_VIETNAMESE_NAME[expected]} (hiện đang là ${COLOR_VIETNAMESE_NAME[actual]}).`,
        )
      }
    }
  }

  // Kiểm tra tổng số lượng ô cho từng màu (4 ô cho 2x2, 9 ô cho 3x3, 16 ô cho 4x4)
  const wrongCountParts: string[] = []
  for (const color of ALL_COLORS) {
    const count = colorCounts[color]
    if (count !== expectedPerColor) {
      const diff = count > expectedPerColor ? `thừa ${count - expectedPerColor}` : `thiếu ${expectedPerColor - count}`
      wrongCountParts.push(`${COLOR_VIETNAMESE_NAME[color]}: ${count}/${expectedPerColor} ô (${diff})`)
    }
  }
  if (wrongCountParts.length > 0) {
    errors.push(
      `Số lượng ô màu chưa chuẩn (mỗi màu trên khối ${size}x${size} phải đủ ${expectedPerColor} ô): ${wrongCountParts.join(', ')}.`,
    )
    return { valid: false, size, expectedPerColor, errors, colorCounts }
  }

  if (errors.length > 0) {
    return { valid: false, size, expectedPerColor, errors, colorCounts }
  }

  // Kiểm tra 8 viên góc chung cho cả 2x2, 3x3, 4x4
  const { cornerPerm, cornerTwistSum } = validate8Corners(state, size, errors)
  if (errors.length > 0) {
    return { valid: false, size, expectedPerColor, errors, colorCounts }
  }

  if (cornerTwistSum % 3 !== 0) {
    errors.push(
      'Lỗi xoắn góc phi vật lý: Có ít nhất 1 viên góc bị xoắn lệch tại chỗ (tổng độ xoắn không chia hết cho 3).',
    )
  }

  // Khối 2x2 chỉ có 8 viên góc, không có ràng buộc chẵn lẻ hoán vị
  if (size === 2) {
    return {
      valid: errors.length === 0,
      size,
      expectedPerColor,
      errors,
      colorCounts,
    }
  }

  // Khối 3x3: kiểm tra 12 cạnh + lật cạnh + chẵn lẻ hoán vị
  if (size === 3) {
    const edgePerm: number[] = new Array<number>(12).fill(-1)
    const edgeUsed = new Set<number>()
    let edgeFlipSum = 0

    for (let i = 0; i < 12; i++) {
      const [[f0, idx0], [f1, idx1]] = EDGE_FACELETS_3X3[i]
      const c0 = state[f0][idx0]
      const c1 = state[f1][idx1]

      let matchedPiece = -1
      let flip = 0

      for (let j = 0; j < 12; j++) {
        const [ec0, ec1] = EDGE_COLORS_3X3[j]
        if (c0 === ec0 && c1 === ec1) {
          matchedPiece = j
          flip = 0
          break
        }
        if (c0 === ec1 && c1 === ec0) {
          matchedPiece = j
          flip = 1
          break
        }
      }

      if (matchedPiece === -1) {
        errors.push(
          `Viên cạnh giữa mặt ${FACE_VIETNAMESE_NAME[f0]} và ${FACE_VIETNAMESE_NAME[f1]} có cặp màu không hợp lệ (${COLOR_VIETNAMESE_NAME[c0]} – ${COLOR_VIETNAMESE_NAME[c1]}).`,
        )
      } else if (edgeUsed.has(matchedPiece)) {
        const [ec0, ec1] = EDGE_COLORS_3X3[matchedPiece]
        errors.push(
          `Viên cạnh ${COLOR_VIETNAMESE_NAME[ec0]} – ${COLOR_VIETNAMESE_NAME[ec1]} bị lặp lại nhiều hơn 1 lần.`,
        )
      } else {
        edgeUsed.add(matchedPiece)
        edgePerm[i] = matchedPiece
        edgeFlipSum += flip
      }
    }

    if (errors.length > 0) {
      return { valid: false, size, expectedPerColor, errors, colorCounts }
    }

    if (edgeFlipSum % 2 !== 0) {
      errors.push(
        'Lỗi lật cạnh phi vật lý: Đang có số lẻ viên cạnh bị lật ngược chiều. Hãy kiểm tra lại màu 2 mặt của một viên cạnh bất kỳ.',
      )
    }

    if (permutationParity(edgePerm) !== permutationParity(cornerPerm)) {
      errors.push(
        'Lỗi hoán vị phi vật lý: Đang có 2 viên cạnh hoặc 2 viên góc bị tráo đổi vị trí đơn lẻ (trạng thái không thể xoay ra nếu không tháo lắp Rubik).',
      )
    }

    return {
      valid: errors.length === 0,
      size,
      expectedPerColor,
      errors,
      colorCounts,
    }
  }

  // Khối 4x4: kiểm tra 24 ô tâm (4 ô mỗi màu) và 24 viên cạnh đơn (wings)
  const centerCounts: Record<StickerColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 }
  const centerIndices4x4 = [5, 6, 9, 10]
  for (const face of FACE_ORDER) {
    for (const idx of centerIndices4x4) {
      centerCounts[state[face][idx]]++
    }
  }

  const badCenterColors: string[] = []
  for (const c of ALL_COLORS) {
    if (centerCounts[c] !== 4) {
      badCenterColors.push(`${COLOR_VIETNAMESE_NAME[c]} (${centerCounts[c]}/4)`)
    }
  }
  if (badCenterColors.length > 0) {
    errors.push(
      `Vùng tâm 4x4 chưa đúng số lượng (mỗi màu phải có đúng 4 ô tâm ở giữa các mặt): ${badCenterColors.join(', ')}.`,
    )
    return { valid: false, size, expectedPerColor, errors, colorCounts }
  }

  const seenWings = new Set<string>()
  for (const [[f0, idx0], [f1, idx1]] of WING_FACELETS_4X4) {
    const c0 = state[f0][idx0]
    const c1 = state[f1][idx1]
    if (c0 === c1 || OPPOSITE_COLOR[c0] === c1) {
      errors.push(
        `Mảnh cạnh 4x4 giữa ${FACE_VIETNAMESE_NAME[f0]} và ${FACE_VIETNAMESE_NAME[f1]} có cặp màu không hợp lệ (${COLOR_VIETNAMESE_NAME[c0]} – ${COLOR_VIETNAMESE_NAME[c1]}).`,
      )
      break
    }
    const key = `${c0}-${c1}`
    if (seenWings.has(key)) {
      errors.push(
        `Mảnh cạnh đơn ${COLOR_VIETNAMESE_NAME[c0]} – ${COLOR_VIETNAMESE_NAME[c1]} bị trùng hướng hoặc lật ngược vị trí trên khối 4x4.`,
      )
      break
    }
    seenWings.add(key)
  }

  return {
    valid: errors.length === 0,
    size,
    expectedPerColor,
    errors,
    colorCounts,
  }
}

export const validateCubeState54 = validateCubeStateNxN
