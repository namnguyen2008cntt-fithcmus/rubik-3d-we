import * as THREE from 'three'
import { createSolvedStateNxN, FACE_ORDER } from './constants'
import type { CubeSize, CubeStateNxN, CubieData, FaceName, StickerColor } from './types'

const tempNormal = new THREE.Vector3()

/**
 * Chuyển tọa độ nguyên đối xứng c ∈ {-(N-1), ..., +(N-1)} (bước nhảy 2) sang chỉ số lưới 0..N-1.
 * Hỗ trợ chung cho cả 2x2 (c ∈ {-1, 1}), 3x3 (c ∈ {-2, 0, 2}) và 4x4 (c ∈ {-3, -1, 1, 3}).
 */
function coordToPosIndex(c: number, size: CubeSize): number {
  return Math.round((c + (size - 1)) / 2)
}

function coordToNegIndex(c: number, size: CubeSize): number {
  return Math.round((size - 1 - c) / 2)
}

/**
 * Xác định mặt (FaceName) và chỉ số ô (0 .. N*N - 1) từ pháp tuyến thế giới và tọa độ nguyên đối xứng (x, y, z).
 */
export function resolveFaceAndSlotNxN(
  nx: number,
  ny: number,
  nz: number,
  x: number,
  y: number,
  z: number,
  size: CubeSize,
): { face: FaceName; index: number } | null {
  let face: FaceName | null = null
  let row = 0
  let col = 0

  if (ny === 1) {
    face = 'U'
    row = coordToPosIndex(z, size)
    col = coordToPosIndex(x, size)
  } else if (ny === -1) {
    face = 'D'
    row = coordToNegIndex(z, size)
    col = coordToPosIndex(x, size)
  } else if (nz === 1) {
    face = 'F'
    row = coordToNegIndex(y, size)
    col = coordToPosIndex(x, size)
  } else if (nz === -1) {
    face = 'B'
    row = coordToNegIndex(y, size)
    col = coordToNegIndex(x, size)
  } else if (nx === 1) {
    face = 'R'
    row = coordToNegIndex(y, size)
    col = coordToNegIndex(z, size)
  } else if (nx === -1) {
    face = 'L'
    row = coordToNegIndex(y, size)
    col = coordToPosIndex(z, size)
  }

  if (!face || row < 0 || row >= size || col < 0 || col >= size) {
    return null
  }

  return { face, index: row * size + col }
}

/** Giữ tương thích ngược cho 3x3 ở hệ tọa độ {-1, 0, 1} cũ nếu cần */
export function resolveFaceAndSlot(
  nx: number,
  ny: number,
  nz: number,
  x: number,
  y: number,
  z: number,
): { face: FaceName; index: number } | null {
  return resolveFaceAndSlotNxN(nx, ny, nz, x * 2, y * 2, z * 2, 3)
}

/**
 * Trích xuất trực tiếp dữ liệu 6 * N * N ô màu từ trạng thái 3D của các cubie.
 */
export function extractStateNxNFromCubies(cubies: CubieData[], size: CubeSize): CubeStateNxN {
  const state = createSolvedStateNxN(size)
  const totalPerFace = size * size

  for (const cubie of cubies) {
    const x = Math.round(cubie.mesh.position.x) || 0
    const y = Math.round(cubie.mesh.position.y) || 0
    const z = Math.round(cubie.mesh.position.z) || 0

    for (const sticker of cubie.stickers) {
      tempNormal.copy(sticker.localNormal).applyQuaternion(cubie.mesh.quaternion)
      const nx = Math.round(tempNormal.x) || 0
      const ny = Math.round(tempNormal.y) || 0
      const nz = Math.round(tempNormal.z) || 0

      const target = resolveFaceAndSlotNxN(nx, ny, nz, x, y, z, size)
      if (target && target.index >= 0 && target.index < totalPerFace) {
        state[target.face][target.index] = sticker.color
      }
    }
  }

  return state
}

export function extractState54FromCubies(cubies: CubieData[]): CubeStateNxN {
  return extractStateNxNFromCubies(cubies, 3)
}

/**
 * Kiểm tra khối Rubik N x N đã được giải hoàn chỉnh hay chưa (mỗi mặt đồng nhất 1 màu).
 */
export function isCubeStateSolved(state: CubeStateNxN): boolean {
  const faceColors = new Set<StickerColor>()
  for (const face of FACE_ORDER) {
    const stickers: StickerColor[] = state[face]
    if (stickers.length === 0) return false
    const first = stickers[0]
    for (let i = 1; i < stickers.length; i++) {
      if (stickers[i] !== first) {
        return false
      }
    }
    faceColors.add(first)
  }
  return faceColors.size === 6
}

export function inferCubeSizeFromState(state: CubeStateNxN): CubeSize {
  const len = state.U.length
  if (len === 4) return 2
  if (len === 16) return 4
  return 3
}

export function areCubeStatesEqual(a: CubeStateNxN, b: CubeStateNxN): boolean {
  for (const face of FACE_ORDER) {
    const arrA = a[face]
    const arrB = b[face]
    if (arrA.length !== arrB.length) return false
    for (let i = 0; i < arrA.length; i++) {
      if (arrA[i] !== arrB[i]) return false
    }
  }
  return true
}
