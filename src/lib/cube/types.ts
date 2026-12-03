import type * as THREE from 'three'

export type CubeSize = 2 | 3 | 4

export type FaceName = 'U' | 'D' | 'L' | 'R' | 'F' | 'B'

export type StickerColor = 'W' | 'Y' | 'G' | 'B' | 'R' | 'O'

export type OuterMoveNotation =
  | 'U'
  | "U'"
  | 'U2'
  | 'D'
  | "D'"
  | 'D2'
  | 'L'
  | "L'"
  | 'L2'
  | 'R'
  | "R'"
  | 'R2'
  | 'F'
  | "F'"
  | 'F2'
  | 'B'
  | "B'"
  | 'B2'

export type WideMoveNotation =
  | 'Uw'
  | "Uw'"
  | 'Uw2'
  | 'Dw'
  | "Dw'"
  | 'Dw2'
  | 'Lw'
  | "Lw'"
  | 'Lw2'
  | 'Rw'
  | "Rw'"
  | 'Rw2'
  | 'Fw'
  | "Fw'"
  | 'Fw2'
  | 'Bw'
  | "Bw'"
  | 'Bw2'

export type InnerSliceMoveNotation =
  | '2U'
  | "2U'"
  | '2U2'
  | '2D'
  | "2D'"
  | '2D2'
  | '2L'
  | "2L'"
  | '2L2'
  | '2R'
  | "2R'"
  | '2R2'
  | '2F'
  | "2F'"
  | '2F2'
  | '2B'
  | "2B'"
  | '2B2'

export type MiddleSliceMoveNotation =
  | 'M'
  | "M'"
  | 'M2'
  | 'E'
  | "E'"
  | 'E2'
  | 'S'
  | "S'"
  | 'S2'

export type MoveNotation =
  | OuterMoveNotation
  | WideMoveNotation
  | InnerSliceMoveNotation
  | MiddleSliceMoveNotation

export type MoveSource = 'player' | 'scramble' | 'solver' | 'system'

/**
 * Mô hình dữ liệu 6 mặt × (N × N) ô màu:
 * - 2x2: 24 ô (4 ô/mặt)
 * - 3x3: 54 ô (9 ô/mặt)
 * - 4x4: 96 ô (16 ô/mặt)
 */
export type CubeStateNxN = Record<FaceName, StickerColor[]>
export type CubeState54 = CubeStateNxN

export type LayerSelectorKind = 'outer' | 'wide' | 'inner'

export interface MoveDefinition {
  notation: MoveNotation
  face: FaceName
  axis: 'x' | 'y' | 'z'
  /** Hướng của mặt gốc (+1 cho U/R/F, -1 cho D/L/B) */
  sideSign: 1 | -1
  layerKind: LayerSelectorKind
  /** Góc xoay (radian) quanh trục dương (+X, +Y, +Z) */
  angle: number
  isPrime: boolean
  isDouble: boolean
  inverse: MoveNotation
  description: string
}

export interface CubieStickerMeta {
  localNormal: THREE.Vector3
  color: StickerColor
  mesh: THREE.Mesh
}

export interface CubieData {
  mesh: THREE.Group
  /** Tọa độ nguyên đối xứng c = 2*i - (N - 1) để Math.round luôn chính xác tuyệt đối cho cả N chẵn và lẻ */
  initialCoords: [number, number, number]
  stickers: CubieStickerMeta[]
}

export interface QueuedMove {
  notation: MoveNotation
  durationMs: number
  source: MoveSource
}

export interface CubieRayHit {
  cubieGroup: THREE.Group
  coords: [number, number, number]
  worldNormal: THREE.Vector3
  hitPoint: THREE.Vector3
}

export interface CubeEngineSnapshot {
  size: CubeSize
  state54: CubeStateNxN
  history: MoveNotation[]
  queueLength: number
  activeMove: MoveNotation | null
  activeMoveSource: MoveSource | null
  lastCompletedSource: MoveSource | null
  playerMoveCount: number
  isSolved: boolean
}
