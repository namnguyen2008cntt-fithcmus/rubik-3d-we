import Cube from 'cubejs'
import rubiksSolver from 'rubiks-cube-solver'
import * as THREE from 'three'
import { FACE_ORDER } from './constants'
import { isCubeStateSolved } from './state54'
import type { CubeState54, FaceName, MoveNotation, StickerColor } from './types'
import { validateCubeState54 } from './validation'

export type SolverMode = 'cfop' | 'optimal'

export type SolverPhaseId =
  | 'cross'
  | 'f2l'
  | 'oll'
  | 'pll'
  | 'optimal'
  | 'anchor2x2'
  | 'ida2x2'
  | 'centers4x4'
  | 'edges4x4'
  | 'reduce3x3'
  | 'parity4x4'

/** Ký hiệu chuẩn quốc tế của 1 bước hướng dẫn (bao gồm cả lớp ngoài, lớp rộng 4x4 và bước xoay đúp 180°) */
export type DisplayMoveToken = MoveNotation

export interface SolverStep {
  index: number
  token: DisplayMoveToken
  /** Các bước xoay 90° nguyên tử truyền vào RubiksCubeEngine (1 bước cho 90°, 2 bước cho 180°) */
  atomicMoves: MoveNotation[]
  /** Các bước xoay ngược lại dùng cho nút "Bước trước (Prev)" */
  inverseAtomicMoves: MoveNotation[]
  phaseId: SolverPhaseId
  phaseTitle: string
  subGoal: string
  moveExplanation: string
}

export interface SolverSubGroup {
  title: string
  explanation: string
  formula: string
  stepIndices: number[]
}

export interface SolverPhase {
  id: SolverPhaseId
  title: string
  badge: string
  summary: string
  subGroups: SolverSubGroup[]
  moveCount: number
}

export interface SolveResult {
  mode: SolverMode
  alreadySolved: boolean
  phases: SolverPhase[]
  steps: SolverStep[]
}

const COLOR_TO_FRUDLB: Record<StickerColor, string> = {
  G: 'f',
  R: 'r',
  W: 'u',
  Y: 'd',
  O: 'l',
  B: 'b',
}

const COLOR_TO_URFDLB: Record<StickerColor, FaceName> = {
  W: 'U',
  R: 'R',
  G: 'F',
  Y: 'D',
  O: 'L',
  B: 'B',
}

const FACE_VI_LABEL: Record<FaceName, string> = {
  U: 'Trên (Trắng)',
  D: 'Dưới (Vàng)',
  L: 'Trái (Cam)',
  R: 'Phải (Đỏ)',
  F: 'Trước (Xanh lá)',
  B: 'Sau (Xanh dương)',
}

let isKociembaInitialized = false

export function ensureKociembaInitialized(): void {
  if (!isKociembaInitialized) {
    Cube.initSolver()
    isKociembaInitialized = true
  }
}

/** Chuyển trạng thái 54 ô sang chuỗi 54 ký tự 'f r u d l b' của rubiks-cube-solver */
export function state54ToFrudlbString(state: CubeState54): string {
  const order: FaceName[] = ['F', 'R', 'U', 'D', 'L', 'B']
  let out = ''
  for (const face of order) {
    for (const color of state[face]) {
      out += COLOR_TO_FRUDLB[color]
    }
  }
  return out
}

/** Chuyển trạng thái 54 ô sang chuỗi 54 ký tự 'U R F D L B' chuẩn Kociemba của cubejs */
export function state54ToKociembaString(state: CubeState54): string {
  let out = ''
  for (const face of FACE_ORDER) {
    for (const color of state[face]) {
      out += COLOR_TO_URFDLB[color]
    }
  }
  return out
}

const FACE_NORMAL: Record<FaceName, THREE.Vector3> = {
  U: new THREE.Vector3(0, 1, 0),
  D: new THREE.Vector3(0, -1, 0),
  R: new THREE.Vector3(1, 0, 0),
  L: new THREE.Vector3(-1, 0, 0),
  F: new THREE.Vector3(0, 0, 1),
  B: new THREE.Vector3(0, 0, -1),
}

const SOLVER_ROTATION_SPEC: Record<string, { axis: THREE.Vector3; mag: number }> = {
  f: { axis: new THREE.Vector3(0, 0, 1), mag: -1 },
  r: { axis: new THREE.Vector3(1, 0, 0), mag: -1 },
  u: { axis: new THREE.Vector3(0, 1, 0), mag: -1 },
  d: { axis: new THREE.Vector3(0, 1, 0), mag: 1 },
  l: { axis: new THREE.Vector3(1, 0, 0), mag: 1 },
  b: { axis: new THREE.Vector3(0, 0, 1), mag: 1 },
  m: { axis: new THREE.Vector3(1, 0, 0), mag: 1 },
  e: { axis: new THREE.Vector3(0, 1, 0), mag: 1 },
  s: { axis: new THREE.Vector3(0, 0, 1), mag: -1 },
}

function normalToFaceName(v: THREE.Vector3): FaceName {
  const x = Math.round(v.x) || 0
  const y = Math.round(v.y) || 0
  const z = Math.round(v.z) || 0
  if (y === 1) return 'U'
  if (y === -1) return 'D'
  if (x === 1) return 'R'
  if (x === -1) return 'L'
  if (z === 1) return 'F'
  return 'B'
}

function makeToken(face: FaceName, dir: 1 | -1 | 2): DisplayMoveToken {
  if (dir === 2) return `${face}2` as DisplayMoveToken
  if (dir === -1) return `${face}'` as DisplayMoveToken
  return face
}

/**
 * Rút gọn các bước liên tiếp trên cùng 1 mặt (ví dụ R + R -> R2, R + R' -> triệt tiêu)
 */
function simplifyDisplayTokens(tokens: DisplayMoveToken[]): DisplayMoveToken[] {
  const stack: Array<{ face: FaceName; turns: number }> = []

  for (const tok of tokens) {
    const face = tok[0] as FaceName
    const turns = tok.endsWith('2') ? 2 : tok.endsWith("'") ? 3 : 1
    const top = stack[stack.length - 1]
    if (top && top.face === face) {
      top.turns = (top.turns + turns) % 4
      if (top.turns === 0) {
        stack.pop()
      }
    } else {
      stack.push({ face, turns })
    }
  }

  return stack.map(({ face, turns }) => {
    if (turns === 2) return `${face}2` as DisplayMoveToken
    if (turns === 3) return `${face}'` as DisplayMoveToken
    return face
  })
}

/**
 * Bộ chuyển đổi tương đương hình học:
 * Chuyển mọi ký hiệu của rubiks-cube-solver (gồm cả Uprime, R2, tầng giữa M/E/S và xoay 2 tầng f/r/u/d/l/b)
 * sang thuần các bước xoay 6 mặt ngoài chuẩn WCA (U, D, L, R, F, B) sao cho 6 viên tâm luôn đứng yên cố định!
 */
class CenterFrameConjugator {
  private readonly centerQuat = new THREE.Quaternion()

  public translateAlgorithm(rawAlg: string): DisplayMoveToken[] {
    const trimmed = rawAlg.trim()
    if (!trimmed) return []

    const rawTokens = trimmed.split(/\s+/).filter(Boolean)
    const out: DisplayMoveToken[] = []
    const invCenter = new THREE.Quaternion()
    const stepQuat = new THREE.Quaternion()

    for (const raw of rawTokens) {
      const firstChar = raw[0]
      if (!firstChar) continue

      const lower = firstChar.toLowerCase()
      const spec = SOLVER_ROTATION_SPEC[lower]
      if (!spec) continue

      const isPrime = raw.toLowerCase().includes('prime') || raw.includes("'")
      const isDouble = raw.includes('2')
      const isMiddleOnly = lower === 'm' || lower === 'e' || lower === 's'
      const isWideTwoLayer = !isMiddleOnly && firstChar === lower

      const dir: 1 | -1 | 2 = isDouble ? 2 : isPrime ? -1 : 1
      let mag = spec.mag
      if (isPrime) mag *= -1
      if (isDouble) mag *= 2
      const angle = mag * (Math.PI / 2)

      invCenter.copy(this.centerQuat).invert()

      if (!isMiddleOnly && !isWideTwoLayer) {
        // Xoay 1 tầng ngoài chuẩn (F, R, U, D, L, B)
        const solverFace = firstChar.toUpperCase() as FaceName
        const ourNormal = FACE_NORMAL[solverFace].clone().applyQuaternion(invCenter)
        const ourFace = normalToFaceName(ourNormal)
        out.push(makeToken(ourFace, dir))
      } else if (isWideTwoLayer) {
        // Xoay 2 tầng (f, r, u, d, l, b) = Xoay mặt đối diện cùng chiều ký hiệu + Xoay toàn khối
        const solverFace = firstChar.toUpperCase() as FaceName
        const oppSolverNormal = FACE_NORMAL[solverFace].clone().negate()
        const ourNormal = oppSolverNormal.applyQuaternion(invCenter)
        const ourFace = normalToFaceName(ourNormal)
        out.push(makeToken(ourFace, dir))

        stepQuat.setFromAxisAngle(spec.axis, angle)
        this.centerQuat.premultiply(stepQuat)
      } else {
        // Xoay tầng giữa (M, E, S): tương đương xoay ngược chiều cả 2 mặt ngoài hai bên + Xoay toàn khối
        // Trong rubiks-cube-solver: M cùng chiều L, E cùng chiều D, S cùng chiều F
        const refFace: FaceName = lower === 'm' ? 'L' : lower === 'e' ? 'D' : 'F'
        const oppFace: FaceName = lower === 'm' ? 'R' : lower === 'e' ? 'U' : 'B'

        const refDir: 1 | -1 | 2 = dir === 2 ? 2 : dir === 1 ? -1 : 1
        const oppDir: 1 | -1 | 2 = dir === 2 ? 2 : dir

        const ourRefFace = normalToFaceName(FACE_NORMAL[refFace].clone().applyQuaternion(invCenter))
        const ourOppFace = normalToFaceName(FACE_NORMAL[oppFace].clone().applyQuaternion(invCenter))

        out.push(makeToken(ourRefFace, refDir))
        out.push(makeToken(ourOppFace, oppDir))

        stepQuat.setFromAxisAngle(spec.axis, angle)
        this.centerQuat.premultiply(stepQuat)
      }
    }

    return simplifyDisplayTokens(out)
  }
}

function tokenToAtomicMoves(token: DisplayMoveToken): {
  atomic: MoveNotation[]
  inverse: MoveNotation[]
  explanation: string
} {
  const face = token[0] as FaceName
  const faceLabel = FACE_VI_LABEL[face]

  if (token.endsWith('2')) {
    const cw = face as MoveNotation
    const ccw = `${face}'` as MoveNotation
    return {
      atomic: [cw, cw],
      inverse: [ccw, ccw],
      explanation: `Xoay mặt ${faceLabel} 180° (2 nấc)`,
    }
  }

  if (token.endsWith("'")) {
    const ccw = token as MoveNotation
    const cw = face as MoveNotation
    return {
      atomic: [ccw],
      inverse: [cw],
      explanation: `Xoay mặt ${faceLabel} 90° ngược chiều kim đồng hồ`,
    }
  }

  const cw = token as MoveNotation
  const ccw = `${face}'` as MoveNotation
  return {
    atomic: [cw],
    inverse: [ccw],
    explanation: `Xoay mặt ${faceLabel} 90° thuận chiều kim đồng hồ`,
  }
}

function normalizePartitionArray(part: string | string[] | undefined): string[] {
  if (!part) return []
  return Array.isArray(part) ? part : [part]
}

/**
 * Giải khối Rubik 3x3 từ trạng thái 54 ô màu bất kỳ (sau khi kiểm tra hợp lệ):
 * - mode = 'cfop': Phương pháp Fridrich (CFOP) 4 giai đoạn trực quan (Cross -> F2L -> OLL -> PLL)
 * - mode = 'optimal': Thuật toán Kociemba 2-Phase ngắn nhất (~20 bước) bằng cubejs
 */
export function solveCube3x3(state: CubeState54, mode: SolverMode): SolveResult {
  const validation = validateCubeState54(state)
  if (!validation.valid) {
    throw new Error(validation.errors[0] ?? 'Trạng thái Rubik không hợp lệ.')
  }

  if (isCubeStateSolved(state)) {
    return {
      mode,
      alreadySolved: true,
      phases: [],
      steps: [],
    }
  }

  if (mode === 'optimal') {
    ensureKociembaInitialized()
    const kociembaStr = state54ToKociembaString(state)
    const cube = Cube.fromString(kociembaStr)
    const rawSolution = cube.solve().trim()
    const tokens = rawSolution
      ? simplifyDisplayTokens(rawSolution.split(/\s+/).filter(Boolean) as DisplayMoveToken[])
      : []

    const steps: SolverStep[] = []
    const stepIndices: number[] = []
    const phaseTitle = 'Giải tối ưu Kociemba (Ngắn nhất)'
    const subGoal = 'Đưa toàn bộ các viên góc và cạnh về vị trí hoàn chỉnh với số bước tối thiểu'

    for (const token of tokens) {
      const { atomic, inverse, explanation } = tokenToAtomicMoves(token)
      const idx = steps.length
      stepIndices.push(idx)
      steps.push({
        index: idx,
        token,
        atomicMoves: atomic,
        inverseAtomicMoves: inverse,
        phaseId: 'optimal',
        phaseTitle,
        subGoal,
        moveExplanation: explanation,
      })
    }

    const phases: SolverPhase[] =
      steps.length > 0
        ? [
            {
              id: 'optimal',
              title: phaseTitle,
              badge: 'Kociemba 2-Phase',
              summary: `Thuật toán tối ưu tìm ra lời giải ngắn gọn chỉ gồm ${steps.length} bước xoay.`,
              moveCount: steps.length,
              subGroups: [
                {
                  title: 'Chuỗi công thức tối ưu',
                  explanation: subGoal,
                  formula: tokens.join(' '),
                  stepIndices,
                },
              ],
            },
          ]
        : []

    return {
      mode,
      alreadySolved: steps.length === 0,
      phases,
      steps,
    }
  }

  // Chế độ Học tập CFOP 4 giai đoạn với rubiks-cube-solver
  const frudlb = state54ToFrudlbString(state)
  const runFridrich =
    typeof rubiksSolver === 'function'
      ? rubiksSolver
      : (rubiksSolver as unknown as { default: typeof rubiksSolver }).default

  const partitions = runFridrich(frudlb, { partitioned: true })
  const conjugator = new CenterFrameConjugator()

  const steps: SolverStep[] = []
  const phases: SolverPhase[] = []

  const appendPhase = (
    id: SolverPhaseId,
    title: string,
    badge: string,
    summary: string,
    rawSegments: string[],
    getSegmentMeta: (segIdx: number) => { title: string; explanation: string },
  ) => {
    const subGroups: SolverSubGroup[] = []
    let phaseMoveCount = 0

    rawSegments.forEach((rawSeg, segIdx) => {
      const tokens = conjugator.translateAlgorithm(rawSeg)
      if (tokens.length === 0) return

      const meta = getSegmentMeta(segIdx)
      const indices: number[] = []

      for (const token of tokens) {
        const { atomic, inverse, explanation } = tokenToAtomicMoves(token)
        const idx = steps.length
        indices.push(idx)
        steps.push({
          index: idx,
          token,
          atomicMoves: atomic,
          inverseAtomicMoves: inverse,
          phaseId: id,
          phaseTitle: title,
          subGoal: meta.explanation,
          moveExplanation: explanation,
        })
      }

      phaseMoveCount += tokens.length
      subGroups.push({
        title: meta.title,
        explanation: meta.explanation,
        formula: tokens.join(' '),
        stepIndices: indices,
      })
    })

    if (subGroups.length > 0) {
      phases.push({
        id,
        title,
        badge,
        summary,
        subGroups,
        moveCount: phaseMoveCount,
      })
    }
  }

  const crossNames = [
    'Cạnh chữ thập thứ 1',
    'Cạnh chữ thập thứ 2',
    'Cạnh chữ thập thứ 3',
    'Cạnh chữ thập thứ 4',
  ]
  appendPhase(
    'cross',
    '1. Cross — Chữ thập Trắng',
    'Giai đoạn 1',
    'Đưa 4 viên cạnh màu Trắng lên mặt Trên và khớp đúng màu tâm 4 mặt bên.',
    normalizePartitionArray(partitions.cross),
    (idx) => ({
      title: crossNames[idx] ?? `Cạnh Cross #${idx + 1}`,
      explanation: `Đưa viên cạnh Trắng thứ ${idx + 1} về đúng vị trí chữ thập và khớp màu tâm bên.`,
    }),
  )

  appendPhase(
    'f2l',
    '2. F2L — Hoàn thiện Tầng 1 & 2',
    'Giai đoạn 2',
    'Ghép từng cặp viên Góc Trắng và viên Cạnh tầng giữa rồi đưa vào 4 khe F2L.',
    normalizePartitionArray(partitions.f2l),
    (idx) => ({
      title: `Cặp góc–cạnh F2L #${idx + 1}`,
      explanation: `Ghép và đưa cặp góc tầng 1 + cạnh tầng 2 thứ ${idx + 1} vào đúng khe.`,
    }),
  )

  appendPhase(
    'oll',
    '3. OLL — Định hướng Mặt Vàng',
    'Giai đoạn 3',
    'Lật toàn bộ 9 ô màu Vàng hướng đồng nhất về mặt Dưới (OLL).',
    normalizePartitionArray(partitions.oll),
    () => ({
      title: 'Công thức định hướng mặt Vàng',
      explanation: 'Xoay lật các viên tầng cuối để toàn bộ mặt Vàng đồng nhất một màu.',
    }),
  )

  appendPhase(
    'pll',
    '4. PLL — Hoán vị Hoàn tất',
    'Giai đoạn 4',
    'Hoán vị các viên góc và cạnh tầng Vàng về đúng mặt bên để hoàn thành khối Rubik.',
    normalizePartitionArray(partitions.pll),
    () => ({
      title: 'Công thức hoán vị tầng cuối',
      explanation: 'Đưa các viên cạnh và góc tầng cuối về đúng vị trí khớp hoàn toàn 6 mặt.',
    }),
  )

  // Kiểm chứng an toàn 100% trên mô hình toán học: nếu còn lệch căn chỉnh cuối (AUF), tự động bổ sung
  const verifyCube = Cube.fromString(state54ToKociembaString(state))
  if (steps.length > 0) {
    verifyCube.move(steps.map((s) => s.token).join(' '))
  }
  if (!verifyCube.isSolved()) {
    ensureKociembaInitialized()
    const cleanupAlg = verifyCube.solve().trim()
    if (cleanupAlg) {
      const extraTokens = simplifyDisplayTokens(
        cleanupAlg.split(/\s+/).filter(Boolean) as DisplayMoveToken[],
      )
      if (extraTokens.length > 0) {
        const extraIndices: number[] = []
        const phaseTitle = '4. PLL — Hoán vị Hoàn tất'
        const subGoal = 'Căn chỉnh bước cuối để khớp hoàn toàn 6 mặt khối Rubik.'
        for (const token of extraTokens) {
          const { atomic, inverse, explanation } = tokenToAtomicMoves(token)
          const idx = steps.length
          extraIndices.push(idx)
          steps.push({
            index: idx,
            token,
            atomicMoves: atomic,
            inverseAtomicMoves: inverse,
            phaseId: 'pll',
            phaseTitle,
            subGoal,
            moveExplanation: explanation,
          })
        }
        const existingPll = phases.find((p) => p.id === 'pll')
        if (existingPll) {
          existingPll.subGroups.push({
            title: 'Căn chỉnh tầng cuối (AUF)',
            explanation: subGoal,
            formula: extraTokens.join(' '),
            stepIndices: extraIndices,
          })
          existingPll.moveCount += extraTokens.length
        } else {
          phases.push({
            id: 'pll',
            title: phaseTitle,
            badge: 'Giai đoạn 4',
            summary: 'Hoán vị và căn chỉnh tầng cuối để hoàn tất khối Rubik.',
            moveCount: extraTokens.length,
            subGroups: [
              {
                title: 'Căn chỉnh tầng cuối (AUF)',
                explanation: subGoal,
                formula: extraTokens.join(' '),
                stepIndices: extraIndices,
              },
            ],
          })
        }
      }
    }
  }

  return {
    mode: 'cfop',
    alreadySolved: steps.length === 0,
    phases,
    steps,
  }
}
