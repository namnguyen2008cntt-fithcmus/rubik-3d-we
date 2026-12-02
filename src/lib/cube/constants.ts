import * as THREE from 'three'
import type {
  CubeSize,
  CubeStateNxN,
  FaceName,
  LayerSelectorKind,
  MoveDefinition,
  MoveNotation,
  StickerColor,
} from './types'

/**
 * Chuẩn màu quốc tế WCA:
 * - Trắng (U, +Y) đối Vàng (D, -Y)
 * - Xanh lá (F, +Z) đối Xanh dương (B, -Z)
 * - Đỏ (R, +X) đối Cam (L, -X)
 */
export const FACE_DEFAULT_COLOR: Record<FaceName, StickerColor> = {
  U: 'W',
  D: 'Y',
  F: 'G',
  B: 'B',
  R: 'R',
  L: 'O',
}

export const STICKER_HEX: Record<StickerColor, string> = {
  W: '#F8FAFC',
  Y: '#FACC15',
  G: '#10B981',
  B: '#2563EB',
  R: '#EF4444',
  O: '#F97316',
}

export const CUBIE_BODY_HEX = '#0F172A'

export const FACE_AXES: Record<'x' | 'y' | 'z', THREE.Vector3> = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
}

const HALF_PI = Math.PI / 2
const PI = Math.PI

interface BaseFaceMeta {
  face: FaceName
  axis: 'x' | 'y' | 'z'
  sideSign: 1 | -1
  /** Góc xoay thuận kim đồng hồ khi nhìn thẳng vào mặt đó */
  cwAngle: number
  viName: string
}

const BASE_FACES: BaseFaceMeta[] = [
  { face: 'U', axis: 'y', sideSign: 1, cwAngle: -HALF_PI, viName: 'Mặt Trên (Trắng)' },
  { face: 'D', axis: 'y', sideSign: -1, cwAngle: HALF_PI, viName: 'Mặt Dưới (Vàng)' },
  { face: 'R', axis: 'x', sideSign: 1, cwAngle: -HALF_PI, viName: 'Mặt Phải (Đỏ)' },
  { face: 'L', axis: 'x', sideSign: -1, cwAngle: HALF_PI, viName: 'Mặt Trái (Cam)' },
  { face: 'F', axis: 'z', sideSign: 1, cwAngle: -HALF_PI, viName: 'Mặt Trước (Xanh lá)' },
  { face: 'B', axis: 'z', sideSign: -1, cwAngle: HALF_PI, viName: 'Mặt Sau (Xanh dương)' },
]

function buildMoveDefinitions(): Record<MoveNotation, MoveDefinition> {
  const map = {} as Record<MoveNotation, MoveDefinition>

  const kinds: Array<{
    kind: LayerSelectorKind
    formatBase: (f: FaceName) => string
    layerDesc: string
  }> = [
    { kind: 'outer', formatBase: (f) => f, layerDesc: '' },
    { kind: 'wide', formatBase: (f) => `${f}w`, layerDesc: '2 lớp rộng ' },
    { kind: 'inner', formatBase: (f) => `2${f}`, layerDesc: 'lớp trong ' },
  ]

  for (const meta of BASE_FACES) {
    for (const k of kinds) {
      const prefix = k.formatBase(meta.face)
      const cw = prefix as MoveNotation
      const ccw = `${prefix}'` as MoveNotation
      const dbl = `${prefix}2` as MoveNotation

      map[cw] = {
        notation: cw,
        face: meta.face,
        axis: meta.axis,
        sideSign: meta.sideSign,
        layerKind: k.kind,
        angle: meta.cwAngle,
        isPrime: false,
        isDouble: false,
        inverse: ccw,
        description: `Xoay ${k.layerDesc}${meta.viName} 90° thuận kim đồng hồ`,
      }

      map[ccw] = {
        notation: ccw,
        face: meta.face,
        axis: meta.axis,
        sideSign: meta.sideSign,
        layerKind: k.kind,
        angle: -meta.cwAngle,
        isPrime: true,
        isDouble: false,
        inverse: cw,
        description: `Xoay ${k.layerDesc}${meta.viName} 90° ngược kim đồng hồ`,
      }

      map[dbl] = {
        notation: dbl,
        face: meta.face,
        axis: meta.axis,
        sideSign: meta.sideSign,
        layerKind: k.kind,
        angle: meta.cwAngle > 0 ? PI : -PI,
        isPrime: false,
        isDouble: true,
        inverse: dbl,
        description: `Xoay ${k.layerDesc}${meta.viName} 180°`,
      }
    }
  }

  return map
}

export const MOVE_DEFINITIONS: Record<MoveNotation, MoveDefinition> = buildMoveDefinitions()

export const ALL_MOVES: MoveNotation[] = [
  'U',
  "U'",
  'D',
  "D'",
  'L',
  "L'",
  'R',
  "R'",
  'F',
  "F'",
  'B',
  "B'",
]

export const WIDE_4X4_MOVES: MoveNotation[] = [
  'Uw',
  "Uw'",
  'Dw',
  "Dw'",
  'Lw',
  "Lw'",
  'Rw',
  "Rw'",
  'Fw',
  "Fw'",
  'Bw',
  "Bw'",
]

export const FACE_ORDER: FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B']

/** Số bước Scramble chuẩn WCA theo kích thước khối */
export const WCA_SCRAMBLE_LENGTH: Record<CubeSize, number> = {
  2: 11,
  3: 20,
  4: 40,
}

export function createSolvedStateNxN(size: CubeSize = 3): CubeStateNxN {
  const count = size * size
  return {
    U: Array<StickerColor>(count).fill('W'),
    D: Array<StickerColor>(count).fill('Y'),
    F: Array<StickerColor>(count).fill('G'),
    B: Array<StickerColor>(count).fill('B'),
    R: Array<StickerColor>(count).fill('R'),
    L: Array<StickerColor>(count).fill('O'),
  }
}

export function createSolvedState54(): CubeStateNxN {
  return createSolvedStateNxN(3)
}

export function getInverseMove(move: MoveNotation): MoveNotation {
  return MOVE_DEFINITIONS[move].inverse
}
