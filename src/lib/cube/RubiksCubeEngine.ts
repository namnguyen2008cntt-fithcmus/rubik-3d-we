import * as THREE from 'three'
import {
  CUBIE_BODY_HEX,
  FACE_AXES,
  FACE_DEFAULT_COLOR,
  MOVE_DEFINITIONS,
  STICKER_HEX,
  createSolvedStateNxN,
  resolveSliceMoveNotation,
} from './constants'
import { generateScrambleMoves } from './scramble'
import {
  extractStateNxNFromCubies,
  inferCubeSizeFromState,
  isCubeStateSolved,
  resolveFaceAndSlotNxN,
} from './state54'
import type {
  CubeEngineSnapshot,
  CubeSize,
  CubeStateNxN,
  CubieData,
  CubieRayHit,
  CubieStickerMeta,
  FaceName,
  MoveDefinition,
  MoveNotation,
  MoveSource,
  QueuedMove,
  StickerColor,
} from './types'

type SnapshotListener = (snapshot: CubeEngineSnapshot) => void

interface ActiveAnimation {
  notation: MoveNotation | null
  source: MoveSource
  axisVec: THREE.Vector3
  startAngle: number
  targetAngle: number
  elapsedMs: number
  durationMs: number
  activeCubies: CubieData[]
}

interface InteractiveDragState {
  axis: 'x' | 'y' | 'z'
  axisVec: THREE.Vector3
  layerCoord: number
  currentAngle: number
  activeCubies: CubieData[]
}

const DEFAULT_MOVE_DURATION_MS = 175
const SCRAMBLE_MOVE_DURATION_MS = 85

function createRoundedStickerShape(size: number, radius: number): THREE.Shape {
  const half = size / 2
  const r = Math.min(radius, half)
  const shape = new THREE.Shape()

  shape.moveTo(-half + r, -half)
  shape.lineTo(half - r, -half)
  shape.quadraticCurveTo(half, -half, half, -half + r)
  shape.lineTo(half, half - r)
  shape.quadraticCurveTo(half, half, half - r, half)
  shape.lineTo(-half + r, half)
  shape.quadraticCurveTo(-half, half, -half, half - r)
  shape.lineTo(-half, -half + r)
  shape.quadraticCurveTo(-half, -half, -half + r, -half)

  return shape
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

/**
 * Chuẩn hóa Quaternion của từng cubie về đúng ma trận xoay trực giao 90° (chỉ gồm -1, 0, 1).
 * Tuyệt đối không dùng góc Euler theo đúng RULES.md.
 */
const snapRotMatrix = new THREE.Matrix4()
function snapQuaternionOrthogonal90(quaternion: THREE.Quaternion): void {
  snapRotMatrix.makeRotationFromQuaternion(quaternion)
  const e = snapRotMatrix.elements
  e[0] = Math.round(e[0]) || 0
  e[1] = Math.round(e[1]) || 0
  e[2] = Math.round(e[2]) || 0
  e[3] = 0
  e[4] = Math.round(e[4]) || 0
  e[5] = Math.round(e[5]) || 0
  e[6] = Math.round(e[6]) || 0
  e[7] = 0
  e[8] = Math.round(e[8]) || 0
  e[9] = Math.round(e[9]) || 0
  e[10] = Math.round(e[10]) || 0
  e[11] = 0
  e[12] = 0
  e[13] = 0
  e[14] = 0
  e[15] = 1

  quaternion.setFromRotationMatrix(snapRotMatrix).normalize()
}

function matchesLayerCoord(coord: number, def: MoveDefinition, size: CubeSize): boolean {
  const maxCoord = size - 1
  const outerTarget = def.sideSign * maxCoord

  if (def.layerKind === 'outer' || size === 2) {
    return coord === outerTarget
  }

  if (def.layerKind === 'wide') {
    if (size === 4) {
      return def.sideSign === 1 ? coord >= 1 : coord <= -1
    }
    return def.sideSign === 1 ? coord >= 0 : coord <= 0
  }

  // layerKind === 'inner'
  if (size === 4) {
    return coord === def.sideSign * 1
  }
  return coord === 0
}

export class RubiksCubeEngine {
  public readonly rootGroup: THREE.Group
  private readonly pivotGroup: THREE.Group
  private size: CubeSize
  private cubies: CubieData[] = []

  private readonly bodyGeometry: THREE.BoxGeometry
  private readonly stickerGeometry: THREE.ShapeGeometry
  private readonly bodyMaterial: THREE.MeshStandardMaterial
  private readonly stickerMaterials: Record<StickerColor, THREE.MeshStandardMaterial>

  private moveQueue: QueuedMove[] = []
  private activeAnimation: ActiveAnimation | null = null
  private interactiveDrag: InteractiveDragState | null = null
  private history: MoveNotation[] = []
  private playerMoveCount = 0
  private lastCompletedSource: MoveSource | null = null
  private stateNxN: CubeStateNxN
  private listeners = new Set<SnapshotListener>()

  constructor(initialSize: CubeSize = 3) {
    this.size = initialSize
    this.stateNxN = createSolvedStateNxN(initialSize)

    this.rootGroup = new THREE.Group()
    this.pivotGroup = new THREE.Group()
    this.rootGroup.add(this.pivotGroup)

    // Hệ tọa độ nguyên đối xứng bước nhảy 2 (khoảng cách tâm 2 cubie liền kề = 2.0)
    // giúp Math.round luôn là số nguyên chính xác cho cả khối chẵn (2x2, 4x4) lẫn khối lẻ (3x3)!
    this.bodyGeometry = new THREE.BoxGeometry(1.9, 1.9, 1.9)
    this.bodyMaterial = new THREE.MeshStandardMaterial({
      color: CUBIE_BODY_HEX,
      roughness: 0.35,
      metalness: 0.15,
    })

    const stickerShape = createRoundedStickerShape(1.66, 0.2)
    this.stickerGeometry = new THREE.ShapeGeometry(stickerShape, 8)

    this.stickerMaterials = {
      W: new THREE.MeshStandardMaterial({ color: STICKER_HEX.W, roughness: 0.2, metalness: 0.05 }),
      Y: new THREE.MeshStandardMaterial({ color: STICKER_HEX.Y, roughness: 0.2, metalness: 0.05 }),
      G: new THREE.MeshStandardMaterial({ color: STICKER_HEX.G, roughness: 0.2, metalness: 0.05 }),
      B: new THREE.MeshStandardMaterial({ color: STICKER_HEX.B, roughness: 0.2, metalness: 0.05 }),
      R: new THREE.MeshStandardMaterial({ color: STICKER_HEX.R, roughness: 0.2, metalness: 0.05 }),
      O: new THREE.MeshStandardMaterial({ color: STICKER_HEX.O, roughness: 0.2, metalness: 0.05 }),
    }

    this.buildCubies()
    this.syncStateFrom3D()
  }

  public getSize(): CubeSize {
    return this.size
  }

  /** Đổi kích thước khối (2x2, 3x3, 4x4) động ngay trên cùng một Scene 3D */
  public setSize(newSize: CubeSize): void {
    if (this.size === newSize) {
      this.reset()
      return
    }

    this.abortActiveMove()
    this.clearCubieMeshes()
    this.size = newSize
    this.history = []
    this.playerMoveCount = 0
    this.lastCompletedSource = 'system'
    this.buildCubies()
    this.syncStateFrom3D()
    this.emit()
  }

  private clearCubieMeshes(): void {
    for (const cubie of this.cubies) {
      this.rootGroup.remove(cubie.mesh)
    }
    this.cubies = []
  }

  private abortActiveMove(): void {
    if (this.interactiveDrag) {
      this.pivotGroup.quaternion.identity()
      this.pivotGroup.updateMatrixWorld(true)
      for (const cubie of this.interactiveDrag.activeCubies) {
        this.rootGroup.attach(cubie.mesh)
        cubie.mesh.position.set(
          Math.round(cubie.mesh.position.x) || 0,
          Math.round(cubie.mesh.position.y) || 0,
          Math.round(cubie.mesh.position.z) || 0,
        )
        snapQuaternionOrthogonal90(cubie.mesh.quaternion)
        cubie.mesh.updateMatrixWorld(true)
      }
      this.interactiveDrag = null
    }
    if (this.activeAnimation) {
      for (const cubie of this.activeAnimation.activeCubies) {
        this.rootGroup.attach(cubie.mesh)
      }
      this.activeAnimation = null
    }
    this.moveQueue = []
    this.pivotGroup.position.set(0, 0, 0)
    this.pivotGroup.quaternion.identity()
    this.pivotGroup.updateMatrixWorld(true)
  }

  private buildCubies(): void {
    const defaultStickerNormal = new THREE.Vector3(0, 0, 1)
    const stickerOffset = 0.962
    const maxCoord = this.size - 1

    const faceSpecs: Array<{
      face: FaceName
      condition: (x: number, y: number, z: number) => boolean
      normal: THREE.Vector3
    }> = [
      { face: 'U', condition: (_x, y, _z) => y === maxCoord, normal: new THREE.Vector3(0, 1, 0) },
      { face: 'D', condition: (_x, y, _z) => y === -maxCoord, normal: new THREE.Vector3(0, -1, 0) },
      { face: 'R', condition: (x, _y, _z) => x === maxCoord, normal: new THREE.Vector3(1, 0, 0) },
      { face: 'L', condition: (x, _y, _z) => x === -maxCoord, normal: new THREE.Vector3(-1, 0, 0) },
      { face: 'F', condition: (_x, _y, z) => z === maxCoord, normal: new THREE.Vector3(0, 0, 1) },
      { face: 'B', condition: (_x, _y, z) => z === -maxCoord, normal: new THREE.Vector3(0, 0, -1) },
    ]

    for (let ix = 0; ix < this.size; ix++) {
      const x = 2 * ix - maxCoord
      for (let iy = 0; iy < this.size; iy++) {
        const y = 2 * iy - maxCoord
        for (let iz = 0; iz < this.size; iz++) {
          const z = 2 * iz - maxCoord
          // Chỉ sinh các cubie bề mặt để tối ưu hiệu năng WebGL trên khối 4x4 (56 cubie thay vì 64)
          if (Math.abs(x) !== maxCoord && Math.abs(y) !== maxCoord && Math.abs(z) !== maxCoord) {
            continue
          }

          const cubieGroup = new THREE.Group()
          cubieGroup.position.set(x, y, z)
          cubieGroup.quaternion.identity()

          const bodyMesh = new THREE.Mesh(this.bodyGeometry, this.bodyMaterial)
          bodyMesh.userData = {
            isCubieBody: true,
            cubieGroup,
          }
          cubieGroup.add(bodyMesh)

          const stickers: CubieStickerMeta[] = []

          for (const spec of faceSpecs) {
            if (spec.condition(x, y, z)) {
              const color = FACE_DEFAULT_COLOR[spec.face]
              const stickerMesh = new THREE.Mesh(this.stickerGeometry, this.stickerMaterials[color])

              stickerMesh.quaternion.setFromUnitVectors(defaultStickerNormal, spec.normal)
              stickerMesh.position.copy(spec.normal).multiplyScalar(stickerOffset)
              stickerMesh.userData = {
                isSticker: true,
                cubieGroup,
                localNormal: spec.normal.clone(),
              }

              cubieGroup.add(stickerMesh)
              stickers.push({
                localNormal: spec.normal.clone(),
                color,
                mesh: stickerMesh,
              })
            }
          }

          this.rootGroup.add(cubieGroup)
          this.cubies.push({
            mesh: cubieGroup,
            initialCoords: [x, y, z],
            stickers,
          })
        }
      }
    }
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener)
    listener(this.getSnapshot())
    return () => {
      this.listeners.delete(listener)
    }
  }

  public getSnapshot(): CubeEngineSnapshot {
    return {
      size: this.size,
      state54: {
        U: [...this.stateNxN.U],
        D: [...this.stateNxN.D],
        L: [...this.stateNxN.L],
        R: [...this.stateNxN.R],
        F: [...this.stateNxN.F],
        B: [...this.stateNxN.B],
      },
      history: [...this.history],
      queueLength: this.moveQueue.length,
      activeMove: this.activeAnimation?.notation ?? null,
      activeMoveSource: this.activeAnimation?.source ?? null,
      lastCompletedSource: this.lastCompletedSource,
      playerMoveCount: this.playerMoveCount,
      isSolved: isCubeStateSolved(this.stateNxN),
    }
  }

  private emit(): void {
    const snapshot = this.getSnapshot()
    for (const listener of this.listeners) {
      listener(snapshot)
    }
  }

  public enqueueMove(
    notation: MoveNotation,
    durationMs = DEFAULT_MOVE_DURATION_MS,
    source: MoveSource = 'player',
  ): void {
    const def = MOVE_DEFINITIONS[notation]
    if (!def) return
    const adjustedDuration = def.isDouble ? Math.round(durationMs * 1.25) : durationMs
    this.moveQueue.push({ notation, durationMs: adjustedDuration, source })
    this.tryStartNextMove()
    this.emit()
  }

  public enqueueMoves(
    notations: MoveNotation[],
    durationMs = SCRAMBLE_MOVE_DURATION_MS,
    source: MoveSource = 'solver',
  ): void {
    for (const notation of notations) {
      const def = MOVE_DEFINITIONS[notation]
      if (!def) continue
      const adjustedDuration = def.isDouble ? Math.round(durationMs * 1.22) : durationMs
      this.moveQueue.push({ notation, durationMs: adjustedDuration, source })
    }
    this.tryStartNextMove()
    this.emit()
  }

  /** Thực thi tức thời một danh sách nước đi không qua thời gian chờ (hữu ích cho tính toán mô phỏng nội bộ) */
  public applyMovesInstant(notations: MoveNotation[], source: MoveSource = 'system'): void {
    for (const notation of notations) {
      const def = MOVE_DEFINITIONS[notation]
      if (!def) continue
      const axisVec = FACE_AXES[def.axis]
      this.pivotGroup.position.set(0, 0, 0)
      this.pivotGroup.quaternion.identity()
      this.pivotGroup.updateMatrixWorld(true)

      const activeCubies = this.cubies.filter((cubie) =>
        matchesLayerCoord(Math.round(cubie.mesh.position[def.axis]), def, this.size),
      )

      for (const cubie of activeCubies) {
        this.pivotGroup.attach(cubie.mesh)
      }

      this.pivotGroup.quaternion.setFromAxisAngle(axisVec, def.angle)
      this.pivotGroup.updateMatrixWorld(true)

      for (const cubie of activeCubies) {
        this.rootGroup.attach(cubie.mesh)
        cubie.mesh.position.set(
          Math.round(cubie.mesh.position.x) || 0,
          Math.round(cubie.mesh.position.y) || 0,
          Math.round(cubie.mesh.position.z) || 0,
        )
        cubie.mesh.scale.set(1, 1, 1)
        snapQuaternionOrthogonal90(cubie.mesh.quaternion)
        cubie.mesh.updateMatrixWorld(true)
      }

      this.pivotGroup.quaternion.identity()
      this.pivotGroup.updateMatrixWorld(true)
      this.history.push(notation)
      if (source === 'player') {
        this.playerMoveCount++
      }
      this.lastCompletedSource = source
    }

    this.syncStateFrom3D()
    this.emit()
  }

  /** Xáo ngẫu nhiên chuẩn WCA theo kích thước khối (2x2: 11, 3x3: 20, 4x4: 40 bước) */
  public scramble(customSteps?: number): MoveNotation[] {
    this.playerMoveCount = 0
    const moves = generateScrambleMoves(this.size, customSteps)
    const perMoveMs = this.size === 4 ? 55 : SCRAMBLE_MOVE_DURATION_MS
    this.enqueueMoves(moves, perMoveMs, 'scramble')
    return moves
  }

  public clearHistoryOnly(): void {
    this.history = []
    this.playerMoveCount = 0
    this.emit()
  }

  public reset(): void {
    this.setState54(createSolvedStateNxN(this.size))
  }

  public setState54(targetState: CubeStateNxN): void {
    const targetSize = inferCubeSizeFromState(targetState)
    if (targetSize !== this.size) {
      this.abortActiveMove()
      this.clearCubieMeshes()
      this.size = targetSize
      this.buildCubies()
    } else {
      this.abortActiveMove()
    }

    for (const cubie of this.cubies) {
      const [ix, iy, iz] = cubie.initialCoords
      cubie.mesh.position.set(ix, iy, iz)
      cubie.mesh.quaternion.identity()
      cubie.mesh.scale.set(1, 1, 1)
      cubie.mesh.updateMatrixWorld(true)

      for (const sticker of cubie.stickers) {
        const nx = Math.round(sticker.localNormal.x) || 0
        const ny = Math.round(sticker.localNormal.y) || 0
        const nz = Math.round(sticker.localNormal.z) || 0
        const slot = resolveFaceAndSlotNxN(nx, ny, nz, ix, iy, iz, this.size)
        if (slot) {
          const nextColor = targetState[slot.face][slot.index]
          sticker.color = nextColor
          sticker.mesh.material = this.stickerMaterials[nextColor]
        }
      }
    }

    this.history = []
    this.playerMoveCount = 0
    this.lastCompletedSource = 'system'
    this.syncStateFrom3D()
    this.emit()
  }

  public pickStickerFaceSlot(object: THREE.Object3D): { face: FaceName; index: number } | null {
    if (this.activeAnimation || this.moveQueue.length > 0 || this.interactiveDrag) return null
    const data = object.userData as
      | { isSticker?: boolean; cubieGroup?: THREE.Group; localNormal?: THREE.Vector3 }
      | undefined
    if (!data?.isSticker || !data.cubieGroup || !data.localNormal) return null

    const x = Math.round(data.cubieGroup.position.x) || 0
    const y = Math.round(data.cubieGroup.position.y) || 0
    const z = Math.round(data.cubieGroup.position.z) || 0

    const worldNormal = data.localNormal.clone().applyQuaternion(data.cubieGroup.quaternion)
    const nx = Math.round(worldNormal.x) || 0
    const ny = Math.round(worldNormal.y) || 0
    const nz = Math.round(worldNormal.z) || 0

    return resolveFaceAndSlotNxN(nx, ny, nz, x, y, z, this.size)
  }

  public isBusy(): boolean {
    return (
      this.activeAnimation !== null ||
      this.moveQueue.length > 0 ||
      this.interactiveDrag !== null
    )
  }

  /**
   * Nhận diện viên cubie & vector pháp tuyến mặt thế giới khi người chơi chạm/click bằng Raycaster.
   * Hỗ trợ cả trường hợp chạm trúng miếng dán màu (sticker) lẫn viền nhựa đen của viên cubie.
   */
  public pickCubieRayHit(hit: THREE.Intersection): CubieRayHit | null {
    if (this.isBusy()) return null

    const userData = hit.object.userData as
      | {
          isSticker?: boolean
          isCubieBody?: boolean
          cubieGroup?: THREE.Group
          localNormal?: THREE.Vector3
        }
      | undefined

    const cubieGroup = userData?.cubieGroup
    if (!cubieGroup) return null

    const cx = Math.round(cubieGroup.position.x) || 0
    const cy = Math.round(cubieGroup.position.y) || 0
    const cz = Math.round(cubieGroup.position.z) || 0

    const worldNormal = new THREE.Vector3()
    if (userData?.isSticker && userData.localNormal) {
      worldNormal.copy(userData.localNormal).applyQuaternion(cubieGroup.quaternion)
    } else if (hit.face) {
      worldNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld)
    } else {
      return null
    }

    // Chuẩn hóa pháp tuyến về đúng trục đơn vị chính (±X, ±Y, ±Z)
    const ax = Math.abs(worldNormal.x)
    const ay = Math.abs(worldNormal.y)
    const az = Math.abs(worldNormal.z)
    if (ax >= ay && ax >= az) {
      worldNormal.set(worldNormal.x >= 0 ? 1 : -1, 0, 0)
    } else if (ay >= ax && ay >= az) {
      worldNormal.set(0, worldNormal.y >= 0 ? 1 : -1, 0)
    } else {
      worldNormal.set(0, 0, worldNormal.z >= 0 ? 1 : -1)
    }

    return {
      cubieGroup,
      coords: [cx, cy, cz],
      worldNormal,
      hitPoint: hit.point.clone(),
    }
  }

  /**
   * Bắt đầu xoay tương tác theo tay (gom các cubie thuộc tầng `layerCoord` vào `pivotGroup` tạm thời theo đúng RULES.md)
   */
  public beginInteractiveDrag(axis: 'x' | 'y' | 'z', layerCoord: number): boolean {
    if (this.isBusy()) return false

    const activeCubies = this.cubies.filter(
      (cubie) => (Math.round(cubie.mesh.position[axis]) || 0) === layerCoord,
    )
    if (activeCubies.length === 0) return false

    this.pivotGroup.position.set(0, 0, 0)
    this.pivotGroup.quaternion.identity()
    this.pivotGroup.updateMatrixWorld(true)

    for (const cubie of activeCubies) {
      this.pivotGroup.attach(cubie.mesh)
    }

    this.interactiveDrag = {
      axis,
      axisVec: FACE_AXES[axis],
      layerCoord,
      currentAngle: 0,
      activeCubies,
    }
    return true
  }

  /**
   * Cập nhật góc xoay thời gian thực bằng Quaternion khi chuột/ngón tay đang kéo
   */
  public setInteractiveDragAngle(angleRad: number): void {
    if (!this.interactiveDrag) return
    this.interactiveDrag.currentAngle = angleRad
    this.pivotGroup.quaternion.setFromAxisAngle(this.interactiveDrag.axisVec, angleRad)
  }

  /**
   * Khi người chơi thả tay (`pointerup` / `pointercancel`):
   * Tự động hít (snap) êm ái từ góc kéo hiện tại về bội số 90° (`quarterTurns * π/2`),
   * sau đó làm tròn tọa độ `Math.round` & chuẩn hóa Quaternion 90° theo đúng `RULES.md`.
   */
  public finishInteractiveDrag(
    quarterTurns: -2 | -1 | 0 | 1 | 2,
    source: MoveSource = 'player',
  ): MoveNotation | null {
    if (!this.interactiveDrag) return null

    const drag = this.interactiveDrag
    this.interactiveDrag = null

    const targetAngle = quarterTurns * (Math.PI / 2)
    const notation =
      quarterTurns === 0
        ? null
        : resolveSliceMoveNotation(drag.axis, drag.layerCoord, quarterTurns, this.size)

    const remainingAngle = Math.abs(targetAngle - drag.currentAngle)
    const snapDurationMs = Math.max(45, Math.min(135, Math.round((remainingAngle / (Math.PI / 2)) * 115)))

    this.activeAnimation = {
      notation,
      source,
      axisVec: drag.axisVec,
      startAngle: drag.currentAngle,
      targetAngle,
      elapsedMs: 0,
      durationMs: snapDurationMs,
      activeCubies: drag.activeCubies,
    }

    this.emit()
    return notation
  }

  private tryStartNextMove(): void {
    if (this.activeAnimation || this.moveQueue.length === 0) {
      return
    }

    const next = this.moveQueue.shift()!
    const def = MOVE_DEFINITIONS[next.notation]
    const axisVec = FACE_AXES[def.axis]

    const qLen = this.moveQueue.length
    const speedFactor = qLen >= 15 ? 0.5 : qLen >= 6 ? 0.65 : qLen >= 3 ? 0.8 : 1
    const effectiveDuration = Math.max(40, next.durationMs * speedFactor)

    this.pivotGroup.position.set(0, 0, 0)
    this.pivotGroup.quaternion.identity()
    this.pivotGroup.updateMatrixWorld(true)

    const activeCubies = this.cubies.filter((cubie) =>
      matchesLayerCoord(Math.round(cubie.mesh.position[def.axis]), def, this.size),
    )

    for (const cubie of activeCubies) {
      this.pivotGroup.attach(cubie.mesh)
    }

    this.activeAnimation = {
      notation: next.notation,
      source: next.source,
      axisVec,
      startAngle: 0,
      targetAngle: def.angle,
      elapsedMs: 0,
      durationMs: effectiveDuration,
      activeCubies,
    }
  }

  public update(deltaMs: number): void {
    if (this.interactiveDrag) {
      // Đang giữ chuột/ngón tay kéo trực tiếp trên tầng Rubik
      return
    }

    if (!this.activeAnimation) {
      this.tryStartNextMove()
      return
    }

    const anim = this.activeAnimation
    anim.elapsedMs += deltaMs

    if (anim.elapsedMs < anim.durationMs) {
      const progress = Math.min(1, anim.elapsedMs / anim.durationMs)
      const eased = easeOutCubic(progress)
      const angleNow = anim.startAngle + (anim.targetAngle - anim.startAngle) * eased
      this.pivotGroup.quaternion.setFromAxisAngle(anim.axisVec, angleNow)
      return
    }

    this.pivotGroup.quaternion.setFromAxisAngle(anim.axisVec, anim.targetAngle)
    this.pivotGroup.updateMatrixWorld(true)

    for (const cubie of anim.activeCubies) {
      this.rootGroup.attach(cubie.mesh)

      cubie.mesh.position.set(
        Math.round(cubie.mesh.position.x) || 0,
        Math.round(cubie.mesh.position.y) || 0,
        Math.round(cubie.mesh.position.z) || 0,
      )
      cubie.mesh.scale.set(1, 1, 1)
      snapQuaternionOrthogonal90(cubie.mesh.quaternion)
      cubie.mesh.updateMatrixWorld(true)
    }

    this.pivotGroup.quaternion.identity()
    this.pivotGroup.updateMatrixWorld(true)

    if (anim.notation !== null) {
      this.history.push(anim.notation)
      if (anim.source === 'player') {
        this.playerMoveCount++
      }
      this.lastCompletedSource = anim.source
    }
    this.activeAnimation = null
    this.syncStateFrom3D()

    this.tryStartNextMove()
    this.emit()
  }

  private syncStateFrom3D(): void {
    this.stateNxN = extractStateNxNFromCubies(this.cubies, this.size)
  }

  public dispose(): void {
    this.bodyGeometry.dispose()
    this.stickerGeometry.dispose()
    this.bodyMaterial.dispose()
    for (const mat of Object.values(this.stickerMaterials)) {
      mat.dispose()
    }
  }
}
