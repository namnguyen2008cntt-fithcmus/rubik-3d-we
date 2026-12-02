import Cube from 'cubejs'
import * as THREE from 'three'
import {
  FACE_AXES,
  FACE_DEFAULT_COLOR,
  FACE_ORDER,
  MOVE_DEFINITIONS,
  getInverseMove,
} from './constants'
import {
  ensureKociembaInitialized,
  solveCube3x3,
  state54ToKociembaString,
} from './solver3x3'
import type {
  SolveResult,
  SolverMode,
  SolverPhase,
  SolverPhaseId,
  SolverStep,
  SolverSubGroup,
} from './solver3x3'
import {
  inferCubeSizeFromState,
  isCubeStateSolved,
  resolveFaceAndSlotNxN,
} from './state54'
import type {
  CubeSize,
  CubeStateNxN,
  FaceName,
  MoveNotation,
  OuterMoveNotation,
  StickerColor,
} from './types'
import { validateCubeStateNxN } from './validation'

const COLOR_TO_ID: Record<StickerColor, number> = {
  W: 0,
  R: 1,
  G: 2,
  Y: 3,
  O: 4,
  B: 5,
}

const ID_TO_COLOR: StickerColor[] = ['W', 'R', 'G', 'Y', 'O', 'B']

const OUTER_MOVES_18: OuterMoveNotation[] = [
  'U',
  "U'",
  'U2',
  'D',
  "D'",
  'D2',
  'L',
  "L'",
  'L2',
  'R',
  "R'",
  'R2',
  'F',
  "F'",
  'F2',
  'B',
  "B'",
  'B2',
]

const MOVES_2X2_URF: OuterMoveNotation[] = [
  'U',
  "U'",
  'U2',
  'R',
  "R'",
  'R2',
  'F',
  "F'",
  'F2',
]

const WIDE_AND_OUTER_4X4: MoveNotation[] = [
  ...OUTER_MOVES_18,
  'Uw',
  "Uw'",
  'Uw2',
  'Dw',
  "Dw'",
  'Dw2',
  'Lw',
  "Lw'",
  'Lw2',
  'Rw',
  "Rw'",
  'Rw2',
  'Fw',
  "Fw'",
  'Fw2',
  'Bw',
  "Bw'",
  'Bw2',
]

function faceOffset(face: FaceName, size: CubeSize): number {
  return FACE_ORDER.indexOf(face) * size * size
}

function encodeStateToBytes(state: CubeStateNxN, size: CubeSize): Uint8Array {
  const perFace = size * size
  const arr = new Uint8Array(6 * perFace)
  for (let f = 0; f < 6; f++) {
    const face = FACE_ORDER[f]
    const stickers = state[face]
    const base = f * perFace
    for (let i = 0; i < perFace; i++) {
      arr[base + i] = COLOR_TO_ID[stickers[i]]
    }
  }
  return arr
}

function decodeBytesToState(arr: Uint8Array, size: CubeSize): CubeStateNxN {
  const perFace = size * size
  const out = {
    U: [] as StickerColor[],
    R: [] as StickerColor[],
    F: [] as StickerColor[],
    D: [] as StickerColor[],
    L: [] as StickerColor[],
    B: [] as StickerColor[],
  }
  for (let f = 0; f < 6; f++) {
    const face = FACE_ORDER[f]
    const base = f * perFace
    for (let i = 0; i < perFace; i++) {
      out[face].push(ID_TO_COLOR[arr[base + i]])
    }
  }
  return out
}

function matchesLayerForSolver(coord: number, move: MoveNotation, size: CubeSize): boolean {
  const def = MOVE_DEFINITIONS[move]
  const maxCoord = size - 1
  if (def.layerKind === 'outer' || size === 2) {
    return coord === def.sideSign * maxCoord
  }
  if (def.layerKind === 'wide') {
    if (size === 4) {
      return def.sideSign === 1 ? coord >= 1 : coord <= -1
    }
    return def.sideSign === 1 ? coord >= 0 : coord <= 0
  }
  if (size === 4) {
    return coord === def.sideSign * 1
  }
  return coord === 0
}

function buildMovePermutation(move: MoveNotation, size: CubeSize): Uint8Array {
  const perFace = size * size
  const total = 6 * perFace
  const perm = new Uint8Array(total)
  const def = MOVE_DEFINITIONS[move]
  const axisVec = FACE_AXES[def.axis]
  const quat = new THREE.Quaternion().setFromAxisAngle(axisVec, def.angle)
  const maxCoord = size - 1

  const pos = new THREE.Vector3()
  const norm = new THREE.Vector3()

  const faceSpecs: Array<{
    face: FaceName
    cond: (x: number, y: number, z: number) => boolean
    n: [number, number, number]
  }> = [
    { face: 'U', cond: (_x, y, _z) => y === maxCoord, n: [0, 1, 0] },
    { face: 'D', cond: (_x, y, _z) => y === -maxCoord, n: [0, -1, 0] },
    { face: 'R', cond: (x, _y, _z) => x === maxCoord, n: [1, 0, 0] },
    { face: 'L', cond: (x, _y, _z) => x === -maxCoord, n: [-1, 0, 0] },
    { face: 'F', cond: (_x, _y, z) => z === maxCoord, n: [0, 0, 1] },
    { face: 'B', cond: (_x, _y, z) => z === -maxCoord, n: [0, 0, -1] },
  ]

  for (let ix = 0; ix < size; ix++) {
    const x = 2 * ix - maxCoord
    for (let iy = 0; iy < size; iy++) {
      const y = 2 * iy - maxCoord
      for (let iz = 0; iz < size; iz++) {
        const z = 2 * iz - maxCoord
        if (Math.abs(x) !== maxCoord && Math.abs(y) !== maxCoord && Math.abs(z) !== maxCoord) {
          continue
        }

        const coordAlongAxis = def.axis === 'x' ? x : def.axis === 'y' ? y : z
        const rotated = matchesLayerForSolver(coordAlongAxis, move, size)

        for (const spec of faceSpecs) {
          if (!spec.cond(x, y, z)) continue
          const srcSlot = resolveFaceAndSlotNxN(spec.n[0], spec.n[1], spec.n[2], x, y, z, size)!
          const srcIdx = faceOffset(srcSlot.face, size) + srcSlot.index

          if (!rotated) {
            perm[srcIdx] = srcIdx
          } else {
            pos.set(x, y, z).applyQuaternion(quat)
            norm.set(spec.n[0], spec.n[1], spec.n[2]).applyQuaternion(quat)
            const rx = Math.round(pos.x) || 0
            const ry = Math.round(pos.y) || 0
            const rz = Math.round(pos.z) || 0
            const rnx = Math.round(norm.x) || 0
            const rny = Math.round(norm.y) || 0
            const rnz = Math.round(norm.z) || 0
            const dstSlot = resolveFaceAndSlotNxN(rnx, rny, rnz, rx, ry, rz, size)!
            const dstIdx = faceOffset(dstSlot.face, size) + dstSlot.index
            perm[srcIdx] = dstIdx
          }
        }
      }
    }
  }

  return perm
}

function applyPerm(state: Uint8Array, perm: Uint8Array): Uint8Array {
  const next = new Uint8Array(state.length)
  for (let i = 0; i < state.length; i++) {
    next[perm[i]] = state[i]
  }
  return next
}

function composePerms(permsList: Uint8Array[]): Uint8Array {
  const n = permsList[0].length
  let cur = new Uint8Array(n)
  for (let i = 0; i < n; i++) cur[i] = i
  for (const p of permsList) {
    const next = new Uint8Array(n)
    for (let i = 0; i < n; i++) {
      next[i] = p[cur[i]]
    }
    cur = next
  }
  return cur
}

function applyMoveList(
  state: Uint8Array,
  moves: MoveNotation[],
  permMap: Record<string, Uint8Array>,
): Uint8Array {
  let cur = state
  for (const m of moves) {
    cur = applyPerm(cur, permMap[m])
  }
  return cur
}

function simplifyMoveSequence(moves: MoveNotation[]): MoveNotation[] {
  const stack: Array<{ base: string; turns: number }> = []

  for (const m of moves) {
    let base: string = m
    let turns = 1
    if (m.endsWith('2')) {
      base = m.slice(0, -1)
      turns = 2
    } else if (m.endsWith("'")) {
      base = m.slice(0, -1)
      turns = 3
    }

    const top = stack[stack.length - 1]
    if (top && top.base === base) {
      top.turns = (top.turns + turns) % 4
      if (top.turns === 0) {
        stack.pop()
      }
    } else {
      stack.push({ base, turns })
    }
  }

  return stack.map(({ base, turns }) => {
    if (turns === 2) return `${base}2` as MoveNotation
    if (turns === 3) return `${base}'` as MoveNotation
    return base as MoveNotation
  })
}

function buildSolverStep(
  index: number,
  token: MoveNotation,
  phaseId: SolverPhaseId,
  phaseTitle: string,
  subGoal: string,
): SolverStep {
  const def = MOVE_DEFINITIONS[token]
  const inv = getInverseMove(token)
  return {
    index,
    token,
    atomicMoves: [token],
    inverseAtomicMoves: [inv],
    phaseId,
    phaseTitle,
    subGoal,
    moveExplanation: def.description,
  }
}

// ============================================================================
// PHẦN 1: BỘ GIẢI TỐI ƯU KHỐI 2x2 (IDA* VỚI BẢNG KHOẢNG CÁCH CHÍNH XÁC <= 11 BƯỚC)
// ============================================================================

const CORNERS_2X2_SLOTS: ReadonlyArray<readonly [number, number, number]> = [
  [3, 4, 9], // 0: URF
  [2, 8, 17], // 1: UFL
  [0, 16, 21], // 2: ULB
  [1, 20, 5], // 3: UBR
  [13, 11, 6], // 4: DFR
  [12, 19, 10], // 5: DLF
  [15, 7, 22], // 6: DRB
  [14, 23, 18], // 7: DBL (góc neo cố định)
]

const CORNER_TARGET_IDS_2X2: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 2], // URF
  [0, 2, 4], // UFL
  [0, 4, 5], // ULB
  [0, 5, 1], // UBR
  [3, 2, 1], // DFR
  [3, 4, 2], // DLF
  [3, 1, 5], // DRB
  [3, 5, 4], // DBL
]

interface Tables2x2 {
  perms: Record<string, Uint8Array>
  cpMove: Int8Array[]
  coMove: Int8Array[]
  cpDist: Uint8Array
  coDist: Uint8Array
}

let cached2x2Tables: Tables2x2 | null = null

const FACT_7 = [1, 1, 2, 6, 24, 120, 720]

function rankPerm7(cp: ArrayLike<number>): number {
  let rank = 0
  for (let i = 0; i < 7; i++) {
    let smaller = 0
    for (let j = i + 1; j < 7; j++) {
      if (cp[j] < cp[i]) smaller++
    }
    rank += smaller * FACT_7[6 - i]
  }
  return rank
}

function unrankPerm7(rank: number, out: number[]): void {
  const avail = [0, 1, 2, 3, 4, 5, 6]
  let r = rank
  for (let i = 0; i < 7; i++) {
    const f = FACT_7[6 - i]
    const idx = Math.floor(r / f)
    r %= f
    out[i] = avail[idx]
    avail.splice(idx, 1)
  }
}

function rankOri6(co: ArrayLike<number>): number {
  let r = 0
  for (let i = 0; i < 6; i++) {
    r = r * 3 + co[i]
  }
  return r
}

function unrankOri6(rank: number, out: number[]): void {
  let r = rank
  let sum = 0
  for (let i = 5; i >= 0; i--) {
    const v = r % 3
    out[i] = v
    sum += v
    r = Math.floor(r / 3)
  }
  out[6] = (3 - (sum % 3)) % 3
}

function extractCorners2x2(arr: Uint8Array): { cp: number[]; co: number[] } {
  const cp = new Array<number>(8).fill(0)
  const co = new Array<number>(8).fill(0)

  for (let i = 0; i < 8; i++) {
    const [s0, s1, s2] = CORNERS_2X2_SLOTS[i]
    const obs = [arr[s0], arr[s1], arr[s2]]
    for (let j = 0; j < 8; j++) {
      const tgt = CORNER_TARGET_IDS_2X2[j]
      for (let ori = 0; ori < 3; ori++) {
        if (
          obs[ori] === tgt[0] &&
          obs[(ori + 1) % 3] === tgt[1] &&
          obs[(ori + 2) % 3] === tgt[2]
        ) {
          cp[i] = j
          co[i] = ori
          break
        }
      }
    }
  }

  return { cp, co }
}

function getTables2x2(): Tables2x2 {
  if (cached2x2Tables) return cached2x2Tables

  const perms: Record<string, Uint8Array> = {}
  for (const m of OUTER_MOVES_18) {
    perms[m] = buildMovePermutation(m, 2)
  }

  const solvedBytes = encodeStateToBytes(
    {
      U: ['W', 'W', 'W', 'W'],
      R: ['R', 'R', 'R', 'R'],
      F: ['G', 'G', 'G', 'G'],
      D: ['Y', 'Y', 'Y', 'Y'],
      L: ['O', 'O', 'O', 'O'],
      B: ['B', 'B', 'B', 'B'],
    },
    2,
  )

  const cpMove: Int8Array[] = []
  const coMove: Int8Array[] = []

  for (let mIdx = 0; mIdx < MOVES_2X2_URF.length; mIdx++) {
    const m = MOVES_2X2_URF[mIdx]
    const moved = applyPerm(solvedBytes, perms[m])
    const { cp, co } = extractCorners2x2(moved)
    cpMove.push(Int8Array.from(cp.slice(0, 7)))
    coMove.push(Int8Array.from(co.slice(0, 7)))
  }

  const cpDist = new Uint8Array(5040).fill(255)
  cpDist[0] = 0
  const cpQueue: number[] = [0]
  const curCp = new Array<number>(7)
  const nxtCp = new Array<number>(7)

  for (let head = 0; head < cpQueue.length; head++) {
    const u = cpQueue[head]
    const d = cpDist[u]
    unrankPerm7(u, curCp)

    for (let mIdx = 0; mIdx < 9; mIdx++) {
      const mapCp = cpMove[mIdx]
      for (let i = 0; i < 7; i++) {
        nxtCp[i] = curCp[mapCp[i]]
      }
      const v = rankPerm7(nxtCp)
      if (cpDist[v] === 255) {
        cpDist[v] = d + 1
        cpQueue.push(v)
      }
    }
  }

  const coDist = new Uint8Array(729).fill(255)
  coDist[0] = 0
  const coQueue: number[] = [0]
  const curCo = new Array<number>(7)
  const nxtCo = new Array<number>(7)

  for (let head = 0; head < coQueue.length; head++) {
    const u = coQueue[head]
    const d = coDist[u]
    unrankOri6(u, curCo)

    for (let mIdx = 0; mIdx < 9; mIdx++) {
      const mapCp = cpMove[mIdx]
      const mapCo = coMove[mIdx]
      for (let i = 0; i < 7; i++) {
        nxtCo[i] = (curCo[mapCp[i]] + mapCo[i]) % 3
      }
      const v = rankOri6(nxtCo)
      if (coDist[v] === 255) {
        coDist[v] = d + 1
        coQueue.push(v)
      }
    }
  }

  cached2x2Tables = { perms, cpMove, coMove, cpDist, coDist }
  return cached2x2Tables
}

function solve2x2(state: CubeStateNxN): SolveResult {
  const tables = getTables2x2()
  let curBytes = encodeStateToBytes(state, 2)

  const isDblAnchored = (b: Uint8Array) => b[14] === 3 && b[23] === 5 && b[18] === 4
  let anchorMoves: MoveNotation[] = []

  if (!isDblAnchored(curBytes)) {
    const anchorPool: OuterMoveNotation[] = [
      'D',
      "D'",
      'D2',
      'L',
      "L'",
      'L2',
      'B',
      "B'",
      'B2',
      'U',
      "U'",
      'U2',
      'R',
      "R'",
      'R2',
      'F',
      "F'",
      'F2',
    ]
    interface AnchorNode {
      bytes: Uint8Array
      path: MoveNotation[]
    }
    const q: AnchorNode[] = [{ bytes: curBytes, path: [] }]
    for (let head = 0; head < q.length; head++) {
      const node = q[head]
      if (node.path.length >= 3) continue
      const lastFace = node.path.length > 0 ? node.path[node.path.length - 1][0] : ''
      for (const m of anchorPool) {
        if (m[0] === lastFace) continue
        const nb = applyPerm(node.bytes, tables.perms[m])
        const np = [...node.path, m]
        if (isDblAnchored(nb)) {
          anchorMoves = np
          curBytes = nb
          q.length = 0
          break
        }
        q.push({ bytes: nb, path: np })
      }
    }
  }

  const { cp: initCp8, co: initCo8 } = extractCorners2x2(curBytes)
  const startCp = initCp8.slice(0, 7)
  const startCo = initCo8.slice(0, 7)

  const idaPath: number[] = []

  const dfs = (
    cp: number[],
    co: number[],
    g: number,
    bound: number,
    lastFaceIdx: number,
  ): number => {
    const cpRank = rankPerm7(cp)
    const coRank = rankOri6(co)
    const h = Math.max(tables.cpDist[cpRank], tables.coDist[coRank])
    const f = g + h
    if (f > bound) return f
    if (cpRank === 0 && coRank === 0) return -1

    let minNext = Infinity
    for (let mIdx = 0; mIdx < 9; mIdx++) {
      const faceIdx = Math.floor(mIdx / 3)
      if (faceIdx === lastFaceIdx) continue

      const mapCp = tables.cpMove[mIdx]
      const mapCo = tables.coMove[mIdx]
      const nextCp = new Array<number>(7)
      const nextCo = new Array<number>(7)
      for (let i = 0; i < 7; i++) {
        nextCp[i] = cp[mapCp[i]]
        nextCo[i] = (co[mapCp[i]] + mapCo[i]) % 3
      }

      idaPath.push(mIdx)
      const res = dfs(nextCp, nextCo, g + 1, bound, faceIdx)
      if (res === -1) return -1
      if (res < minNext) minNext = res
      idaPath.pop()
    }

    return minNext
  }

  let bound = Math.max(
    tables.cpDist[rankPerm7(startCp)],
    tables.coDist[rankOri6(startCo)],
  )
  while (bound <= 12) {
    const res = dfs(startCp, startCo, 0, bound, -1)
    if (res === -1) break
    if (res === Infinity) break
    bound = res
  }

  const idaMoves: MoveNotation[] = idaPath.map((idx) => MOVES_2X2_URF[idx])
  const steps: SolverStep[] = []
  const phases: SolverPhase[] = []

  if (anchorMoves.length > 0) {
    const indices: number[] = []
    const title = '1. Cố định Góc Neo Tầng Đáy (DBL)'
    const subGoal = 'Đưa viên góc Vàng–Xanh dương–Cam về góc neo chuẩn để làm mốc giải 7 góc còn lại.'
    for (const m of anchorMoves) {
      const idx = steps.length
      indices.push(idx)
      steps.push(buildSolverStep(idx, m, 'anchor2x2', title, subGoal))
    }
    phases.push({
      id: 'anchor2x2',
      title,
      badge: 'Giai đoạn 1',
      summary: subGoal,
      moveCount: anchorMoves.length,
      subGroups: [
        {
          title: 'Định vị góc neo DBL',
          explanation: subGoal,
          formula: anchorMoves.join(' '),
          stepIndices: indices,
        },
      ],
    })
  }

  if (idaMoves.length > 0) {
    const indices: number[] = []
    const phaseNum = phases.length + 1
    const title = `${phaseNum}. Giải Tối Ưu Khối 2x2 (IDA*)`
    const subGoal =
      'Hoàn thiện đồng thời vị trí và hướng của 7 viên góc còn lại bằng đường đi ngắn nhất (≤ 11 bước).'
    for (const m of idaMoves) {
      const idx = steps.length
      indices.push(idx)
      steps.push(buildSolverStep(idx, m, 'ida2x2', title, subGoal))
    }
    phases.push({
      id: 'ida2x2',
      title,
      badge: 'IDA* Tối ưu',
      summary: `Thuật toán IDA* tìm ra chuỗi ${idaMoves.length} bước tối ưu nhất để hoàn tất cả 6 mặt.`,
      moveCount: idaMoves.length,
      subGroups: [
        {
          title: 'Công thức tối ưu 7 góc (U, R, F)',
          explanation: subGoal,
          formula: idaMoves.join(' '),
          stepIndices: indices,
        },
      ],
    })
  }

  return {
    mode: 'optimal',
    alreadySolved: steps.length === 0,
    phases,
    steps,
  }
}

// ============================================================================
// PHẦN 2: BỘ GIẢI KHỐI 4x4 PHƯƠNG PHÁP REDUCTION 4 GIAI ĐOẠN + XỬ LÝ PARITY
// ============================================================================

const CENTER_SLOTS_4X4: Record<FaceName, readonly [number, number, number, number]> = {
  U: [5, 6, 9, 10],
  R: [21, 22, 25, 26],
  F: [37, 38, 41, 42],
  D: [53, 54, 57, 58],
  L: [69, 70, 73, 74],
  B: [85, 86, 89, 90],
}

const ALL_24_CENTER_INDICES: number[] = [
  ...CENTER_SLOTS_4X4.U,
  ...CENTER_SLOTS_4X4.R,
  ...CENTER_SLOTS_4X4.F,
  ...CENTER_SLOTS_4X4.D,
  ...CENTER_SLOTS_4X4.L,
  ...CENTER_SLOTS_4X4.B,
]

const TARGET_CENTER_COLOR_AT_SLOT: Uint8Array = (() => {
  const arr = new Uint8Array(96)
  for (const f of FACE_ORDER) {
    const cid = COLOR_TO_ID[FACE_DEFAULT_COLOR[f]]
    const base = faceOffset(f, 4)
    for (let i = 0; i < 16; i++) arr[base + i] = cid
  }
  return arr
})()

const DEDGE_SLOTS_4X4: ReadonlyArray<{
  name: string
  wing1: [number, number]
  wing2: [number, number]
}> = [
  { name: 'UB', wing1: [1, 82], wing2: [2, 81] },
  { name: 'UR', wing1: [7, 18], wing2: [11, 17] },
  { name: 'UF', wing1: [13, 33], wing2: [14, 34] },
  { name: 'UL', wing1: [4, 65], wing2: [8, 66] },
  { name: 'DF', wing1: [49, 45], wing2: [50, 46] },
  { name: 'DR', wing1: [55, 29], wing2: [59, 30] },
  { name: 'DB', wing1: [61, 94], wing2: [62, 93] },
  { name: 'DL', wing1: [52, 78], wing2: [56, 77] },
  { name: 'FR', wing1: [39, 20], wing2: [43, 24] },
  { name: 'FL', wing1: [36, 71], wing2: [40, 75] },
  { name: 'BL', wing1: [87, 68], wing2: [91, 72] },
  { name: 'BR', wing1: [84, 23], wing2: [88, 27] },
]

interface CenterMacro {
  moves: MoveNotation[]
  perm: Uint8Array
}

interface Tables4x4 {
  perms: Record<string, Uint8Array>
  center3Cycles: CenterMacro[]
}

let cached4x4Tables: Tables4x4 | null = null

function getTables4x4(): Tables4x4 {
  if (cached4x4Tables) return cached4x4Tables

  const perms: Record<string, Uint8Array> = {}
  for (const m of WIDE_AND_OUTER_4X4) {
    perms[m] = buildMovePermutation(m, 4)
  }

  const conjUDFB: OuterMoveNotation[][] = [
    ['U'], ["U'"], ['U2'], ['D'], ["D'"], ['D2'], ['F'], ["F'"], ['F2'], ['B'], ["B'"], ['B2'],
  ]
  const conjFBRL: OuterMoveNotation[][] = [
    ['F'], ["F'"], ['F2'], ['B'], ["B'"], ['B2'], ['R'], ["R'"], ['R2'], ['L'], ["L'"], ['L2'],
  ]
  const conjUDRL: OuterMoveNotation[][] = [
    ['U'], ["U'"], ['U2'], ['D'], ["D'"], ['D2'], ['R'], ["R'"], ['R2'], ['L'], ["L'"], ['L2'],
  ]

  // Bao gồm cả giao hoán tử 90° (giữa 2 mặt kề nhau) lẫn 180° (giữa 2 mặt đối diện nhau như L <-> R, U <-> D, F <-> B)
  const sliceAxes: Array<{
    pos: MoveNotation[]
    posInv: MoveNotation[]
    neg: MoveNotation[]
    negInv: MoveNotation[]
    conjFaces: OuterMoveNotation[][]
  }> = [
    { pos: ['Rw', "R'"], posInv: ['R', "Rw'"], neg: ["Lw'", 'L'], negInv: ["L'", 'Lw'], conjFaces: conjUDFB },
    { pos: ['Uw', "U'"], posInv: ['U', "Uw'"], neg: ["Dw'", 'D'], negInv: ["D'", 'Dw'], conjFaces: conjFBRL },
    { pos: ['Fw', "F'"], posInv: ['F', "Fw'"], neg: ["Bw'", 'B'], negInv: ["B'", 'Bw'], conjFaces: conjUDRL },
    { pos: ['Rw2', 'R2'], posInv: ['Rw2', 'R2'], neg: ['Lw2', 'L2'], negInv: ['Lw2', 'L2'], conjFaces: conjUDFB },
    { pos: ['Uw2', 'U2'], posInv: ['Uw2', 'U2'], neg: ['Dw2', 'D2'], negInv: ['Dw2', 'D2'], conjFaces: conjFBRL },
    { pos: ['Fw2', 'F2'], posInv: ['Fw2', 'F2'], neg: ['Bw2', 'B2'], negInv: ['Bw2', 'B2'], conjFaces: conjUDRL },
  ]

  const base3Cycles: CenterMacro[] = []
  for (const ax of sliceAxes) {
    for (const fTurn of ax.conjFaces) {
      const fInv = [getInverseMove(fTurn[0])]
      const forward = simplifyMoveSequence([
        ...ax.pos,
        ...fTurn,
        ...ax.neg,
        ...fInv,
        ...ax.posInv,
        ...fTurn,
        ...ax.negInv,
        ...fInv,
      ])
      const backward = simplifyMoveSequence(
        [...forward].reverse().map((m) => getInverseMove(m)),
      )
      base3Cycles.push({
        moves: forward,
        perm: composePerms(forward.map((m) => perms[m])),
      })
      base3Cycles.push({
        moves: backward,
        perm: composePerms(backward.map((m) => perms[m])),
      })
    }
  }

  const center3Cycles: CenterMacro[] = [...base3Cycles]
  for (const setup of OUTER_MOVES_18) {
    const setupInv = getInverseMove(setup)
    for (const c of base3Cycles) {
      const moves = simplifyMoveSequence([setup, ...c.moves, setupInv])
      center3Cycles.push({
        moves,
        perm: composePerms([perms[setup], c.perm, perms[setupInv]]),
      })
    }
  }

  cached4x4Tables = { perms, center3Cycles }
  return cached4x4Tables
}

function countSolvedCentersOnFace(arr: Uint8Array, face: FaceName): number {
  const target = COLOR_TO_ID[FACE_DEFAULT_COLOR[face]]
  let c = 0
  for (const idx of CENTER_SLOTS_4X4[face]) {
    if (arr[idx] === target) c++
  }
  return c
}

function countAllSolvedCenters(arr: Uint8Array): number {
  let c = 0
  for (const idx of ALL_24_CENTER_INDICES) {
    if (arr[idx] === TARGET_CENTER_COLOR_AT_SLOT[idx]) c++
  }
  return c
}

function centerSignature(arr: Uint8Array): string {
  let s = ''
  for (let i = 0; i < 24; i++) {
    s += String(arr[ALL_24_CENTER_INDICES[i]])
  }
  return s
}

function beamSearchCenters(
  startArr: Uint8Array,
  allowedMoves: MoveNotation[],
  perms: Record<string, Uint8Array>,
  scoreFn: (arr: Uint8Array) => number,
  goalFn: (arr: Uint8Array) => boolean,
  maxDepth: number,
  beamWidth: number,
): { arr: Uint8Array; moves: MoveNotation[] } {
  if (goalFn(startArr)) return { arr: startArr, moves: [] }

  interface BeamNode {
    arr: Uint8Array
    moves: MoveNotation[]
    score: number
  }

  let beam: BeamNode[] = [{ arr: startArr, moves: [], score: scoreFn(startArr) }]
  const visited = new Set<string>([centerSignature(startArr)])
  let bestOverall = beam[0]

  for (let depth = 1; depth <= maxDepth; depth++) {
    const nextCandidates: BeamNode[] = []

    for (const node of beam) {
      const lastBase =
        node.moves.length > 0
          ? node.moves[node.moves.length - 1].replace(/['2]$/, '')
          : ''

      for (const m of allowedMoves) {
        const base = m.replace(/['2]$/, '')
        if (base === lastBase) continue

        const nextArr = applyPerm(node.arr, perms[m])
        const sig = centerSignature(nextArr)
        if (visited.has(sig)) continue
        visited.add(sig)

        const nextMoves = [...node.moves, m]
        if (goalFn(nextArr)) {
          return { arr: nextArr, moves: nextMoves }
        }

        const sc = scoreFn(nextArr)
        const cand: BeamNode = { arr: nextArr, moves: nextMoves, score: sc }
        if (sc > bestOverall.score) {
          bestOverall = cand
        }
        nextCandidates.push(cand)
      }
    }

    if (nextCandidates.length === 0) break
    nextCandidates.sort((a, b) => b.score - a.score)
    beam = nextCandidates.slice(0, beamWidth)
  }

  return { arr: bestOverall.arr, moves: bestOverall.moves }
}

function solveCenters4x4(
  startArr: Uint8Array,
  tables: Tables4x4,
): { arr: Uint8Array; udMoves: MoveNotation[]; eqMoves: MoveNotation[] } {
  let cur = startArr
  const udMoves: MoveNotation[] = []
  const eqMoves: MoveNotation[] = []

  const udMovePool: MoveNotation[] = [
    ...OUTER_MOVES_18,
    'Rw',
    "Rw'",
    'Rw2',
    'Lw',
    "Lw'",
    'Lw2',
    'Fw',
    "Fw'",
    'Fw2',
    'Bw',
    "Bw'",
    'Bw2',
  ]

  const stepU = beamSearchCenters(
    cur,
    udMovePool,
    tables.perms,
    (a) => countSolvedCentersOnFace(a, 'U') * 12 + countSolvedCentersOnFace(a, 'D') * 2,
    (a) => countSolvedCentersOnFace(a, 'U') === 4,
    9,
    180,
  )
  cur = stepU.arr
  udMoves.push(...stepU.moves)

  const stepD = beamSearchCenters(
    cur,
    udMovePool,
    tables.perms,
    (a) => countSolvedCentersOnFace(a, 'U') * 25 + countSolvedCentersOnFace(a, 'D') * 12,
    (a) => countSolvedCentersOnFace(a, 'U') === 4 && countSolvedCentersOnFace(a, 'D') === 4,
    12,
    260,
  )
  cur = stepD.arr
  udMoves.push(...stepD.moves)

  const eqMovePool: MoveNotation[] = [
    'F',
    "F'",
    'F2',
    'R',
    "R'",
    'R2',
    'B',
    "B'",
    'B2',
    'L',
    "L'",
    'L2',
    'Uw',
    "Uw'",
    'Uw2',
    'Dw',
    "Dw'",
    'Dw2',
  ]

  const stepFR = beamSearchCenters(
    cur,
    eqMovePool,
    tables.perms,
    (a) =>
      countSolvedCentersOnFace(a, 'F') * 20 +
      countSolvedCentersOnFace(a, 'B') * 16 +
      countSolvedCentersOnFace(a, 'R') * 12 +
      countSolvedCentersOnFace(a, 'L') * 12,
    (a) => countAllSolvedCenters(a) === 24,
    14,
    320,
  )
  cur = stepFR.arr
  eqMoves.push(...stepFR.moves)

  let safety = 0
  while (countAllSolvedCenters(cur) < 24 && safety < 28) {
    safety++
    const currentSolved = countAllSolvedCenters(cur)
    let bestSeq: MoveNotation[] | null = null
    let bestNext: Uint8Array | null = null
    let bestGain = 0

    // Tìm các mặt vẫn còn ô tâm sai để xoay căn chỉnh vị trí trong mặt đó trước khi chạy 3-cycle
    const unsolvedFaces = FACE_ORDER.filter((f) => countSolvedCentersOnFace(cur, f) < 4)
    const faceTurns = (f: FaceName): Array<MoveNotation | null> => [
      null,
      f as MoveNotation,
      `${f}'` as MoveNotation,
      `${f}2` as MoveNotation,
    ]

    const fA = unsolvedFaces[0]
    const fB = unsolvedFaces[1]
    const turnsA = fA ? faceTurns(fA) : [null]
    const turnsB = fB ? faceTurns(fB) : [null]

    for (const tA of turnsA) {
      const afterA = tA ? applyPerm(cur, tables.perms[tA]) : cur
      for (const tB of turnsB) {
        const afterAB = tB ? applyPerm(afterA, tables.perms[tB]) : afterA
        for (const macro of tables.center3Cycles) {
          const next = applyPerm(afterAB, macro.perm)
          const gain = countAllSolvedCenters(next) - currentSolved
          if (gain > bestGain) {
            bestGain = gain
            bestNext = next
            const prefix: MoveNotation[] = []
            if (tA) prefix.push(tA)
            if (tB) prefix.push(tB)
            bestSeq = [...prefix, ...macro.moves]
            if (gain >= 2) break
          }
        }
        if (bestGain >= 2) break
      }
      if (bestGain >= 2) break
    }

    if (bestNext && bestSeq) {
      cur = bestNext
      eqMoves.push(...bestSeq)
    } else {
      break
    }
  }

  return {
    arr: cur,
    udMoves: simplifyMoveSequence(udMoves),
    eqMoves: simplifyMoveSequence(eqMoves),
  }
}

function countPairedDedges(arr: Uint8Array): number {
  let paired = 0
  for (const d of DEDGE_SLOTS_4X4) {
    const [a0, a1] = d.wing1
    const [b0, b1] = d.wing2
    if (arr[a0] === arr[b0] && arr[a1] === arr[b1]) {
      paired++
    }
  }
  return paired
}

function solveEdges4x4(
  startArr: Uint8Array,
  tables: Tables4x4,
): { arr: Uint8Array; moves: MoveNotation[] } {
  let cur = startArr
  const allMoves: MoveNotation[] = []

  const pairTriggersMoves: MoveNotation[][] = [
    ["Uw'", 'R', 'U', "R'", 'F', "R'", "F'", 'R', 'Uw'],
    ['Uw', "L'", "U'", 'L', "F'", 'L', 'F', "L'", "Uw'"],
    ['R', 'U', "R'", 'F', "R'", "F'", 'R', "Uw'", 'R', 'U', "R'", 'F', "R'", "F'", 'R', 'Uw'],
  ]

  const pairTriggers = pairTriggersMoves.map((mList) => ({
    moves: simplifyMoveSequence(mList),
    perm: composePerms(mList.map((m) => tables.perms[m])),
  }))

  let guard = 0
  while (countPairedDedges(cur) < 12 && guard < 20) {
    guard++
    const basePaired = countPairedDedges(cur)

    interface SetupNode {
      arr: Uint8Array
      setup: MoveNotation[]
    }
    const queue: SetupNode[] = [{ arr: cur, setup: [] }]
    let foundStep: { nextArr: Uint8Array; seq: MoveNotation[] } | null = null

    for (let head = 0; head < queue.length && !foundStep; head++) {
      const node = queue[head]

      for (const trig of pairTriggers) {
        const afterTrig = applyPerm(node.arr, trig.perm)
        if (countPairedDedges(afterTrig) > basePaired) {
          foundStep = {
            nextArr: afterTrig,
            seq: [...node.setup, ...trig.moves],
          }
          break
        }
      }

      if (!foundStep && node.setup.length < 4) {
        const lastFace = node.setup.length > 0 ? node.setup[node.setup.length - 1][0] : ''
        for (const m of OUTER_MOVES_18) {
          if (m[0] === lastFace) continue
          queue.push({
            arr: applyPerm(node.arr, tables.perms[m]),
            setup: [...node.setup, m],
          })
        }
      }
    }

    if (!foundStep) {
      break
    }

    cur = foundStep.nextArr
    allMoves.push(...foundStep.seq)
  }

  return {
    arr: cur,
    moves: simplifyMoveSequence(allMoves),
  }
}

function extractReduced3x3State(state4x4: CubeStateNxN): CubeStateNxN {
  const mapFace = (f: FaceName): StickerColor[] => {
    const s = state4x4[f]
    return [s[0], s[1], s[3], s[4], s[5], s[7], s[12], s[13], s[15]]
  }
  return {
    U: mapFace('U'),
    R: mapFace('R'),
    F: mapFace('F'),
    D: mapFace('D'),
    L: mapFace('L'),
    B: mapFace('B'),
  }
}

const PURE_OLL_PARITY_MOVES: MoveNotation[] = [
  'Rw2',
  'R2',
  'B2',
  'U2',
  'Lw',
  "L'",
  'U2',
  "Rw'",
  'R',
  'U2',
  'Rw',
  "R'",
  'U2',
  'F2',
  'Rw',
  "R'",
  'F2',
  "Lw'",
  'L',
  'B2',
  'Rw2',
  'R2',
]

const PURE_PLL_PARITY_MOVES: MoveNotation[] = [
  'Rw2',
  'R2',
  'U2',
  'Rw2',
  'R2',
  'Uw2',
  'Rw2',
  'R2',
  'Uw2',
  'U2',
]

function solve4x4(state: CubeStateNxN): SolveResult {
  const tables = getTables4x4()
  let curBytes = encodeStateToBytes(state, 4)

  const centerRes = solveCenters4x4(curBytes, tables)
  curBytes = centerRes.arr

  const edgeRes = solveEdges4x4(curBytes, tables)
  curBytes = edgeRes.arr

  const afterPairingState = decodeBytesToState(curBytes, 4)
  const virtual3x3 = extractReduced3x3State(afterPairingState)

  let detectedOllParity = false
  let detectedPllParity = false

  const check1 = validateCubeStateNxN(virtual3x3)
  if (!check1.valid) {
    const tmp = virtual3x3.U[7]
    virtual3x3.U[7] = virtual3x3.F[1]
    virtual3x3.F[1] = tmp

    const checkAfterOll = validateCubeStateNxN(virtual3x3)
    if (checkAfterOll.valid) {
      detectedOllParity = true
    } else {
      const swapUfUb = (st: CubeStateNxN) => {
        const u7 = st.U[7]
        st.U[7] = st.U[1]
        st.U[1] = u7
        const f1 = st.F[1]
        st.F[1] = st.B[1]
        st.B[1] = f1
      }

      swapUfUb(virtual3x3)
      if (validateCubeStateNxN(virtual3x3).valid) {
        detectedOllParity = true
        detectedPllParity = true
      } else {
        swapUfUb(virtual3x3)
        const revertTmp = virtual3x3.U[7]
        virtual3x3.U[7] = virtual3x3.F[1]
        virtual3x3.F[1] = revertTmp
        swapUfUb(virtual3x3)
        if (validateCubeStateNxN(virtual3x3).valid) {
          detectedPllParity = true
        }
      }
    }
  }

  ensureKociembaInitialized()
  const cube3 = Cube.fromString(state54ToKociembaString(virtual3x3))
  const raw3x3Alg = cube3.isSolved() ? '' : cube3.solve().trim()
  const reduce3x3Moves = raw3x3Alg
    ? simplifyMoveSequence(raw3x3Alg.split(/\s+/).filter(Boolean) as MoveNotation[])
    : []

  curBytes = applyMoveList(curBytes, reduce3x3Moves, tables.perms)

  let ollParityMoves: MoveNotation[] = []
  let pllParityMoves: MoveNotation[] = []

  if (detectedOllParity) {
    ollParityMoves = [...PURE_OLL_PARITY_MOVES]
    curBytes = applyMoveList(curBytes, ollParityMoves, tables.perms)
  }

  const afterOllState = decodeBytesToState(curBytes, 4)
  if (!isCubeStateSolved(afterOllState)) {
    const checkPost3x3 = extractReduced3x3State(afterOllState)
    if (!validateCubeStateNxN(checkPost3x3).valid || detectedPllParity) {
      pllParityMoves = [...PURE_PLL_PARITY_MOVES]
      curBytes = applyMoveList(curBytes, pllParityMoves, tables.perms)
    }

    const finalState = decodeBytesToState(curBytes, 4)
    if (!isCubeStateSolved(finalState)) {
      const rem3x3 = extractReduced3x3State(finalState)
      if (validateCubeStateNxN(rem3x3).valid) {
        const finishAlg = Cube.fromString(state54ToKociembaString(rem3x3)).solve().trim()
        if (finishAlg) {
          const extra = simplifyMoveSequence(
            finishAlg.split(/\s+/).filter(Boolean) as MoveNotation[],
          )
          pllParityMoves = simplifyMoveSequence([...pllParityMoves, ...extra])
          curBytes = applyMoveList(curBytes, extra, tables.perms)
        }
      }
    }
  }

  const steps: SolverStep[] = []
  const phases: SolverPhase[] = []

  const addPhaseGroup = (
    id: SolverPhaseId,
    title: string,
    badge: string,
    summary: string,
    groups: Array<{ title: string; explanation: string; moves: MoveNotation[] }>,
  ) => {
    const nonEmpty = groups.filter((g) => g.moves.length > 0)
    if (nonEmpty.length === 0) return

    const subGroups: SolverSubGroup[] = []
    let count = 0
    for (const g of nonEmpty) {
      const indices: number[] = []
      for (const m of g.moves) {
        const idx = steps.length
        indices.push(idx)
        steps.push(buildSolverStep(idx, m, id, title, g.explanation))
      }
      count += g.moves.length
      subGroups.push({
        title: g.title,
        explanation: g.explanation,
        formula: g.moves.join(' '),
        stepIndices: indices,
      })
    }

    phases.push({
      id,
      title,
      badge,
      summary,
      moveCount: count,
      subGroups,
    })
  }

  addPhaseGroup(
    'centers4x4',
    '1. Gom 6 Tâm (Centers)',
    'Giai đoạn 1',
    'Gom 24 mảnh tâm lẻ về đúng 6 cụm tâm 2×2 chuẩn quốc tế (Trắng, Vàng, Xanh lá, Đỏ, Xanh dương, Cam).',
    [
      {
        title: 'Gom cụm tâm Trắng (U) & Vàng (D)',
        explanation: 'Ghép 2 thanh tâm Trắng lên mặt Trên và 2 thanh tâm Vàng xuống mặt Dưới.',
        moves: centerRes.udMoves,
      },
      {
        title: 'Gom 4 cụm tâm mặt bên (F, R, B, L)',
        explanation: 'Hoàn thiện 4 cụm tâm tầng giữa mà không làm xáo trộn tâm Trắng & Vàng.',
        moves: centerRes.eqMoves,
      },
    ],
  )

  addPhaseGroup(
    'edges4x4',
    '2. Ghép 12 Cặp Cạnh (Edge Pairing)',
    'Giai đoạn 2',
    "Dùng kỹ thuật Slice–Flip–Slice (Uw' R U R' F R' F' R Uw) ghép 24 cạnh đơn thành 12 cặp cạnh đôi.",
    [
      {
        title: 'Ghép 12 cặp cạnh đôi bảo toàn tâm',
        explanation: 'Đưa các mảnh cạnh cùng màu về khe FL–FR và ghép cặp mà vẫn giữ nguyên 6 cụm tâm.',
        moves: edgeRes.moves,
      },
    ],
  )

  addPhaseGroup(
    'reduce3x3',
    '3. Giải như khối 3x3 (cubejs)',
    'Giai đoạn 3',
    'Sau khi tâm và cạnh đã gom xong, giải các lớp ngoài hệt như khối Rubik 3x3 bằng thuật toán Kociemba.',
    [
      {
        title: 'Công thức giải lớp ngoài 3x3',
        explanation: 'Chỉ xoay 6 mặt ngoài (U, D, L, R, F, B) để đưa toàn bộ góc và cặp cạnh về đúng vị trí.',
        moves: reduce3x3Moves,
      },
    ],
  )

  if (ollParityMoves.length > 0 || pllParityMoves.length > 0) {
    addPhaseGroup(
      'parity4x4',
      '4. Xử lý trường hợp đặc biệt (4x4 Parity)',
      'Parity 4x4',
      'Phát hiện tự động lỗi chẵn lẻ đặc trưng chỉ xuất hiện trên khối chẵn 4x4 và chèn công thức xử lý.',
      [
        {
          title: 'Xử lý OLL Parity (Lật 1 cặp cạnh đơn lẻ UF)',
          explanation: 'Lật tại chỗ cặp cạnh Trắng–Xanh lá (UF) bị ngược chiều mà không làm hỏng phần đã giải.',
          moves: ollParityMoves,
        },
        {
          title: 'Xử lý PLL Parity (Hoán đổi 2 cặp cạnh đối diện)',
          explanation: 'Đổi chỗ trực tiếp 2 cặp cạnh tầng cuối để hoàn tất 100% khối Rubik 4x4.',
          moves: pllParityMoves,
        },
      ],
    )
  }

  return {
    mode: 'cfop',
    alreadySolved: steps.length === 0,
    phases,
    steps,
  }
}

export function solveCubeNxN(state: CubeStateNxN, mode: SolverMode = 'cfop'): SolveResult {
  const validation = validateCubeStateNxN(state)
  if (!validation.valid) {
    throw new Error(validation.errors[0] ?? 'Trạng thái khối Rubik không hợp lệ.')
  }

  if (isCubeStateSolved(state)) {
    return {
      mode,
      alreadySolved: true,
      phases: [],
      steps: [],
    }
  }

  const size = inferCubeSizeFromState(state)
  if (size === 2) {
    return solve2x2(state)
  }
  if (size === 4) {
    return solve4x4(state)
  }
  return solveCube3x3(state, mode)
}
