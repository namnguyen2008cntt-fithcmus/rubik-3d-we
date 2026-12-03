import {
  ChevronLeft,
  ChevronRight,
  Focus,
  Gauge,
  Hand,
  Paintbrush,
  Pause,
  Play,
  SkipBack,
  Timer,
  Trophy,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { FACE_AXES, formatTimerMs } from '../../../lib/cube'
import type { CubeSize, FaceName, RubiksCubeEngine, SolveResult } from '../../../lib/cube'

export interface CanvasGuidedOverlayProps {
  solution: SolveResult
  stepCursor: number
  isPlaying: boolean
  isEngineBusy: boolean
  speedMultiplier: number
  practiceHint?: string | null
  onChangeSpeed: (speed: number) => void
  onPrevStep: () => void
  onNextStep: () => void
  onTogglePlay: () => void
  onRestartSolution: () => void
}

export type FreeplayTimerPhase = 'idle' | 'scrambling' | 'ready' | 'running' | 'finished'

export interface CanvasFreeplayOverlayProps {
  phase: FreeplayTimerPhase
  elapsedMs: number
  isNewPb: boolean
}

interface CubeCanvasProps {
  engine: RubiksCubeEngine
  cubeSize: CubeSize
  canSwipeCube?: boolean
  onSwipeTurnWillStart?: () => void
  isPaintMode?: boolean
  onPaintSticker?: (face: FaceName, index: number) => void
  guidedOverlay?: CanvasGuidedOverlayProps | null
  freeplayOverlay?: CanvasFreeplayOverlayProps | null
  onlineCountdown?: number | null
}

interface ScreenTangentAxisOption {
  rotAxis: 'x' | 'y' | 'z'
  layerCoord: number
  /** Vector đơn vị 2D trên màn hình ứng với chiều tăng dương (+rad) quanh `rotAxis` */
  dirX: number
  dirY: number
  /** Độ dài kéo (pixel) tương ứng với góc xoay 90° */
  pxFor90Deg: number
}

interface ActivePointerSession {
  pointerId: number
  downX: number
  downY: number
  lastX: number
  lastY: number
  lastMoveTime: number
  velX: number
  velY: number
  startedOnEmptyBg: boolean
  hitObject: THREE.Object3D | null
  axisOptions: [ScreenTangentAxisOption, ScreenTangentAxisOption] | null
  lockedOption: ScreenTangentAxisOption | null
}

const BASE_CAMERA_UNIT = new THREE.Vector3(4.5, 3.7, 5.1)
const SWIPE_LOCK_THRESHOLD_PX = 12

function getCameraPosForSize(size: CubeSize): THREE.Vector3 {
  const scale = (2 * size) / 3
  return BASE_CAMERA_UNIT.clone().multiplyScalar(scale)
}

function projectWorldToScreenPx(
  worldPt: THREE.Vector3,
  camera: THREE.Camera,
  rectWidth: number,
  rectHeight: number,
): { x: number; y: number } {
  const ndc = worldPt.clone().project(camera)
  return {
    x: (ndc.x + 1) * 0.5 * rectWidth,
    y: (1 - ndc.y) * 0.5 * rectHeight,
  }
}

export function CubeCanvas({
  engine,
  cubeSize,
  canSwipeCube = true,
  onSwipeTurnWillStart,
  isPaintMode = false,
  onPaintSticker,
  guidedOverlay,
  freeplayOverlay,
  onlineCountdown = null,
}: CubeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const shadowRef = useRef<THREE.Mesh | null>(null)

  const canSwipeCubeRef = useRef(canSwipeCube)
  const onSwipeTurnWillStartRef = useRef(onSwipeTurnWillStart)
  const paintModeRef = useRef(isPaintMode)
  const onPaintStickerRef = useRef(onPaintSticker)

  useEffect(() => {
    canSwipeCubeRef.current = canSwipeCube
    onSwipeTurnWillStartRef.current = onSwipeTurnWillStart
    paintModeRef.current = isPaintMode
    onPaintStickerRef.current = onPaintSticker
  }, [canSwipeCube, isPaintMode, onPaintSticker, onSwipeTurnWillStart])

  useEffect(() => {
    const camera = cameraRef.current
    const controls = controlsRef.current
    const shadow = shadowRef.current
    if (!camera || !controls) return

    const scale = (2 * cubeSize) / 3
    camera.position.copy(getCameraPosForSize(cubeSize))
    controls.minDistance = 4.2 * scale
    controls.maxDistance = 11.8 * scale
    controls.target.set(0, 0, 0)
    controls.update()

    if (shadow) {
      shadow.scale.setScalar(scale)
      shadow.position.set(0, -2.55 * scale, 0)
    }
  }, [cubeSize])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const scene = new THREE.Scene()
    scene.add(engine.rootGroup)

    const width = container.clientWidth || 600
    const height = container.clientHeight || 500

    const initScale = (2 * engine.getSize()) / 3
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200)
    camera.position.copy(getCameraPosForSize(engine.getSize()))
    camera.lookAt(0, 0, 0)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.domElement.style.touchAction = 'none'
    renderer.domElement.style.userSelect = 'none'
    renderer.domElement.style.cursor = 'default'
    container.appendChild(renderer.domElement)

    // Hệ thống ánh sáng ấm & tự nhiên tôn nổi bật 6 màu miếng dán trên nền be cát
    const ambientLight = new THREE.AmbientLight(0xfffdf8, 1.4)
    scene.add(ambientLight)

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x8c7b65, 0.8)
    hemiLight.position.set(0, 20, 0)
    scene.add(hemiLight)

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4)
    keyLight.position.set(14, 22, 18)
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xf5efe6, 0.85)
    fillLight.position.set(-16, -12, -14)
    scene.add(fillLight)

    const rimLight = new THREE.DirectionalLight(0xfde68a, 0.3)
    rimLight.position.set(-12, 16, -18)
    scene.add(rimLight)

    const shadowGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 2.85, 48),
      new THREE.MeshBasicMaterial({
        color: 0x786852,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
      }),
    )
    shadowGlow.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)
    shadowGlow.scale.setScalar(initScale)
    shadowGlow.position.set(0, -2.55 * initScale, 0)
    scene.add(shadowGlow)
    shadowRef.current = shadowGlow

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.075
    controls.enablePan = false
    controls.minDistance = 4.2 * initScale
    controls.maxDistance = 11.8 * initScale
    controls.rotateSpeed = 0.85
    controls.target.set(0, 0, 0)
    controls.update()
    controlsRef.current = controls

    const raycaster = new THREE.Raycaster()
    const pointerNdc = new THREE.Vector2()

    let session: ActivePointerSession | null = null
    let lastEmptyTapAt = 0
    let lastEmptyTapX = 0
    let lastEmptyTapY = 0

    const getRayIntersections = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) {
        return { hits: [] as THREE.Intersection[], rect }
      }
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointerNdc, camera)
      const hits = raycaster.intersectObjects(engine.rootGroup.children, true)
      return { hits, rect }
    }

    /**
     * Xây dựng 2 phương tiếp tuyến chiếu lên màn hình (Screen-Space Projection)
     * ứng với 2 trục xoay vuông góc với pháp tuyến mặt vừa chạm `N`:
     * Vận tốc tiếp tuyến khi quay +1 rad quanh trục `A` là `T = A × N`.
     */
    const buildAxisOptions = (
      coords: [number, number, number],
      worldNormal: THREE.Vector3,
      hitPoint: THREE.Vector3,
      rectWidth: number,
      rectHeight: number,
    ): [ScreenTangentAxisOption, ScreenTangentAxisOption] | null => {
      camera.updateMatrixWorld()

      const candidateAxes: Array<'x' | 'y' | 'z'> =
        Math.abs(worldNormal.x) > 0.5
          ? ['y', 'z']
          : Math.abs(worldNormal.y) > 0.5
            ? ['x', 'z']
            : ['x', 'y']

      const p0Screen = projectWorldToScreenPx(hitPoint, camera, rectWidth, rectHeight)
      const built: ScreenTangentAxisOption[] = []

      for (const rotAxis of candidateAxes) {
        const axisVec = FACE_AXES[rotAxis]
        // T = A × N: hướng dịch chuyển thực tế của bề mặt mang pháp tuyến N khi xoay góc dương quanh A
        const tangent3D = axisVec.clone().cross(worldNormal)
        const p1World = hitPoint.clone().add(tangent3D)
        const p1Screen = projectWorldToScreenPx(p1World, camera, rectWidth, rectHeight)

        const sx = p1Screen.x - p0Screen.x
        const sy = p1Screen.y - p0Screen.y
        const lenPx = Math.hypot(sx, sy)
        if (lenPx < 0.001) continue

        const layerCoord =
          rotAxis === 'x' ? coords[0] : rotAxis === 'y' ? coords[1] : coords[2]

        // Khoảng cách kéo tương đương 90° tỉ lệ tự nhiên theo kích thước khối trên màn hình
        const pxFor90Deg = Math.max(52, Math.min(132, engine.getSize() * lenPx * 1.12))

        built.push({
          rotAxis,
          layerCoord,
          dirX: sx / lenPx,
          dirY: sy / lenPx,
          pxFor90Deg,
        })
      }

      return built.length === 2 ? [built[0], built[1]] : null
    }

    // Sử dụng capture = true để khóa OrbitControls TRƯỚC KHI OrbitControls nhận sự kiện pointerdown khi chạm trúng Rubik!
    const onPointerDownCapture = (ev: PointerEvent) => {
      if (session !== null) return
      if (ev.pointerType === 'mouse' && ev.button !== 0) return

      const { hits, rect } = getRayIntersections(ev.clientX, ev.clientY)
      const now = performance.now()

      // 1. Trường hợp chạm ra vùng nền trống bên ngoài khối Rubik -> OrbitControls xoay góc nhìn Camera tự do
      if (hits.length === 0) {
        controls.enabled = true
        renderer.domElement.style.cursor = 'grabbing'
        session = {
          pointerId: ev.pointerId,
          downX: ev.clientX,
          downY: ev.clientY,
          lastX: ev.clientX,
          lastY: ev.clientY,
          lastMoveTime: now,
          velX: 0,
          velY: 0,
          startedOnEmptyBg: true,
          hitObject: null,
          axisOptions: null,
          lockedOption: null,
        }
        return
      }

      // 2. Chế độ Tô màu (Paint Mode): khóa OrbitControls khi chạm vào miếng dán màu để tô chính xác
      if (paintModeRef.current) {
        controls.enabled = false
        session = {
          pointerId: ev.pointerId,
          downX: ev.clientX,
          downY: ev.clientY,
          lastX: ev.clientX,
          lastY: ev.clientY,
          lastMoveTime: now,
          velX: 0,
          velY: 0,
          startedOnEmptyBg: false,
          hitObject: hits[0].object,
          axisOptions: null,
          lockedOption: null,
        }
        return
      }

      // 3. Nếu đang tạm khóa xoay tầng (đang xáo bài, đang tự chạy lời giải, đang đếm ngược 3-2-1 Online)
      // thì vẫn giữ OrbitControls để người chơi xoay quan sát khối Rubik thoải mái!
      if (!canSwipeCubeRef.current || engine.isBusy()) {
        controls.enabled = true
        renderer.domElement.style.cursor = 'grabbing'
        return
      }

      // 4. Chạm/click trúng viên Rubik -> Khóa ngay OrbitControls và chuẩn bị xoay tầng trực tiếp!
      const rayHit = engine.pickCubieRayHit(hits[0])
      if (!rayHit) {
        controls.enabled = true
        return
      }

      const axisOptions = buildAxisOptions(
        rayHit.coords,
        rayHit.worldNormal,
        rayHit.hitPoint,
        rect.width,
        rect.height,
      )
      if (!axisOptions) {
        controls.enabled = true
        return
      }

      controls.enabled = false
      renderer.domElement.style.cursor = 'grabbing'
      try {
        renderer.domElement.setPointerCapture(ev.pointerId)
      } catch {
        // Bỏ qua trên các trình duyệt không yêu cầu pointer capture
      }

      session = {
        pointerId: ev.pointerId,
        downX: ev.clientX,
        downY: ev.clientY,
        lastX: ev.clientX,
        lastY: ev.clientY,
        lastMoveTime: now,
        velX: 0,
        velY: 0,
        startedOnEmptyBg: false,
        hitObject: hits[0].object,
        axisOptions,
        lockedOption: null,
      }
    }

    const onPointerMove = (ev: PointerEvent) => {
      // Cập nhật con trỏ chuột trên máy tính khi rê vào mặt Rubik (`grab`) hoặc ra ngoài (`default`)
      if (!session) {
        if (ev.pointerType === 'mouse') {
          const { hits } = getRayIntersections(ev.clientX, ev.clientY)
          if (hits.length > 0) {
            renderer.domElement.style.cursor = paintModeRef.current
              ? 'crosshair'
              : canSwipeCubeRef.current
                ? 'grab'
                : 'default'
          } else {
            renderer.domElement.style.cursor = 'default'
          }
        }
        return
      }

      if (ev.pointerId !== session.pointerId) return

      const now = performance.now()
      const dt = Math.max(1, now - session.lastMoveTime)
      session.velX = (ev.clientX - session.lastX) / dt
      session.velY = (ev.clientY - session.lastY) / dt
      session.lastX = ev.clientX
      session.lastY = ev.clientY
      session.lastMoveTime = now

      if (!session.axisOptions) return

      const dx = ev.clientX - session.downX
      const dy = ev.clientY - session.downY
      const dist = Math.hypot(dx, dy)

      // Chờ vượt ngưỡng 12px để chốt chính xác trục xoay tầng theo hướng vuốt trên màn hình
      if (!session.lockedOption) {
        if (dist < SWIPE_LOCK_THRESHOLD_PX) return

        const [opt1, opt2] = session.axisOptions
        const dot1 = dx * opt1.dirX + dy * opt1.dirY
        const dot2 = dx * opt2.dirX + dy * opt2.dirY
        const chosen = Math.abs(dot1) >= Math.abs(dot2) ? opt1 : opt2

        if (!canSwipeCubeRef.current) return
        const started = engine.beginInteractiveDrag(chosen.rotAxis, chosen.layerCoord)
        if (!started) return

        session.lockedOption = chosen
        onSwipeTurnWillStartRef.current?.()
      }

      // Xoay mượt tầng Rubik theo góc kéo thời gian thực của ngón tay / chuột
      const opt = session.lockedOption
      const projPx = dx * opt.dirX + dy * opt.dirY
      const rawAngle = (projPx / opt.pxFor90Deg) * (Math.PI / 2)
      const clampedAngle = Math.max(-Math.PI, Math.min(Math.PI, rawAngle))
      engine.setInteractiveDragAngle(clampedAngle)
    }

    const finalizePointerSession = (ev: PointerEvent, isCancel: boolean) => {
      if (!session || ev.pointerId !== session.pointerId) return

      const cur = session
      session = null

      try {
        if (renderer.domElement.hasPointerCapture(ev.pointerId)) {
          renderer.domElement.releasePointerCapture(ev.pointerId)
        }
      } catch {
        // Bỏ qua
      }

      controls.enabled = true

      const totalDist = Math.hypot(ev.clientX - cur.downX, ev.clientY - cur.downY)

      // 1. Hoàn tất hít (snap) tầng Rubik về góc 90° gần nhất (hoặc hoàn thành 90° nếu vuốt dứt khoát)
      if (cur.lockedOption) {
        const opt = cur.lockedOption
        const dx = ev.clientX - cur.downX
        const dy = ev.clientY - cur.downY
        const projPx = dx * opt.dirX + dy * opt.dirY
        const velAlongAxis = cur.velX * opt.dirX + cur.velY * opt.dirY
        const dragAngle = Math.max(
          -Math.PI,
          Math.min(Math.PI, (projPx / opt.pxFor90Deg) * (Math.PI / 2)),
        )

        let quarterTurns = Math.max(
          -2,
          Math.min(2, Math.round(dragAngle / (Math.PI / 2))),
        ) as -2 | -1 | 0 | 1 | 2

        if (!isCancel && quarterTurns === 0) {
          const isDecisiveDrag = Math.abs(dragAngle) >= 0.24
          const isQuickFlick = Math.abs(velAlongAxis) >= 0.22 && Math.abs(projPx) >= 12
          if (isDecisiveDrag || isQuickFlick) {
            quarterTurns = projPx >= 0 ? 1 : -1
          }
        }

        engine.finishInteractiveDrag(quarterTurns, 'player')
      } else if (!isCancel && paintModeRef.current && onPaintStickerRef.current && totalDist <= 6) {
        // 2. Tô màu miếng dán nếu đang bật chế độ Nhập màu thủ công
        if (cur.hitObject) {
          const slot = engine.pickStickerFaceSlot(cur.hitObject)
          if (slot) {
            onPaintStickerRef.current(slot.face, slot.index)
          }
        }
      } else if (!isCancel && cur.startedOnEmptyBg && totalDist <= 8) {
        // 3. Chạm đúp (Double-tap / Double-click) ra nền trống bên ngoài để đưa Camera về góc chuẩn
        const now = performance.now()
        if (
          now - lastEmptyTapAt <= 320 &&
          Math.hypot(ev.clientX - lastEmptyTapX, ev.clientY - lastEmptyTapY) <= 26
        ) {
          camera.position.copy(getCameraPosForSize(engine.getSize()))
          controls.target.set(0, 0, 0)
          controls.update()
          lastEmptyTapAt = 0
        } else {
          lastEmptyTapAt = now
          lastEmptyTapX = ev.clientX
          lastEmptyTapY = ev.clientY
        }
      }

      if (ev.pointerType === 'mouse') {
        const { hits } = getRayIntersections(ev.clientX, ev.clientY)
        renderer.domElement.style.cursor =
          hits.length > 0
            ? paintModeRef.current
              ? 'crosshair'
              : canSwipeCubeRef.current
                ? 'grab'
                : 'default'
            : 'default'
      } else {
        renderer.domElement.style.cursor = 'default'
      }
    }

    const onPointerUp = (ev: PointerEvent) => finalizePointerSession(ev, false)
    const onPointerCancel = (ev: PointerEvent) => finalizePointerSession(ev, true)

    const domEl = renderer.domElement
    domEl.addEventListener('pointerdown', onPointerDownCapture, { capture: true })
    domEl.addEventListener('pointermove', onPointerMove)
    domEl.addEventListener('pointerup', onPointerUp)
    domEl.addEventListener('pointercancel', onPointerCancel)

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const { width: w, height: h } = entry.contentRect
      if (w <= 0 || h <= 0) return
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    resizeObserver.observe(container)

    let animationFrameId = 0
    let lastTime = performance.now()

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate)
      const deltaMs = Math.min(50, Math.max(0, now - lastTime))
      lastTime = now

      engine.update(deltaMs)
      controls.update()
      renderer.render(scene, camera)
    }

    animationFrameId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(animationFrameId)
      domEl.removeEventListener('pointerdown', onPointerDownCapture, { capture: true })
      domEl.removeEventListener('pointermove', onPointerMove)
      domEl.removeEventListener('pointerup', onPointerUp)
      domEl.removeEventListener('pointercancel', onPointerCancel)
      resizeObserver.disconnect()
      controls.dispose()
      scene.remove(engine.rootGroup)
      shadowGlow.geometry.dispose()
      ;(shadowGlow.material as THREE.Material).dispose()
      renderer.dispose()
      if (domEl.parentNode === container) {
        container.removeChild(domEl)
      }
    }
  }, [engine])

  const handleResetCamera = () => {
    const camera = cameraRef.current
    const controls = controlsRef.current
    if (!camera || !controls) return
    camera.position.copy(getCameraPosForSize(cubeSize))
    controls.target.set(0, 0, 0)
    controls.update()
  }

  const totalGuidedSteps = guidedOverlay?.solution.steps.length ?? 0
  const isGuidedFinished =
    guidedOverlay !== null &&
    guidedOverlay !== undefined &&
    guidedOverlay.stepCursor >= totalGuidedSteps
  const activeGuidedStep =
    guidedOverlay && totalGuidedSteps > 0
      ? guidedOverlay.solution.steps[Math.min(guidedOverlay.stepCursor, totalGuidedSteps - 1)]
      : null

  return (
    <div
      className={`relative h-full w-full touch-none select-none overscroll-none overflow-hidden rounded-2xl border bg-radial-[at_50%_45%] from-[#F2EBE0] via-[#EAE2D3] to-[#DED4C2] shadow-inner transition ${
        isPaintMode
          ? 'border-amber-500 ring-2 ring-amber-500/30'
          : 'border-[#D5CBB8]'
      }`}
    >
      <div ref={containerRef} className="h-full w-full touch-none select-none" />

      {/* Nhãn hướng dẫn góc trên trái */}
      {isPaintMode ? (
        <div className="pointer-events-none absolute top-3 left-3 flex max-w-[calc(100%-160px)] items-center gap-2 rounded-full border border-amber-400/70 bg-amber-50/95 px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-xs backdrop-blur-md">
          <Paintbrush className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span className="truncate">
            Tô màu {cubeSize}×{cubeSize}: Bấm vào ô trên khối 3D hoặc sơ đồ 2D
          </span>
        </div>
      ) : (
        <div className="pointer-events-none absolute top-3 left-3 flex max-w-[calc(100%-160px)] items-center gap-2 rounded-full border border-[#DFD6C7] bg-[#FFFDF9]/90 px-3 py-1.5 text-xs font-medium text-stone-700 shadow-xs backdrop-blur-md">
          <Hand className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span className="truncate">
            Vuốt mặt Rubik để xoay tầng • Kéo nền trống xoay góc nhìn
          </span>
        </div>
      )}

      {/* Nút Đặt lại góc nhìn Camera (hỗ trợ cả chạm đúp ra nền trống) */}
      <button
        type="button"
        onClick={handleResetCamera}
        title="Đặt lại góc nhìn Camera chuẩn (hoặc chạm đúp ra nền trống)"
        className="absolute top-3 right-3 flex items-center gap-1.5 rounded-xl border border-[#DFD6C7] bg-[#FFFDF9]/92 px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-xs backdrop-blur-md transition hover:border-amber-500/60 hover:bg-white hover:text-amber-700 active:scale-95"
      >
        <Focus className="h-3.5 w-3.5 text-amber-600" />
        <span>Đặt lại góc nhìn</span>
      </button>

      {/* Đếm ngược 3 - 2 - 1 lớn chính giữa màn hình 3D khi bắt đầu trận Đấu Online 1v1 */}
      {onlineCountdown !== null && onlineCountdown > 0 && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#FAF7F2]/55 backdrop-blur-[2px]">
          <div className="flex h-28 w-28 animate-bounce items-center justify-center rounded-3xl border-2 border-amber-500 bg-[#FFFDF9] font-mono text-6xl font-black text-amber-600 shadow-xl">
            {onlineCountdown}
          </div>
          <span className="mt-3 rounded-full border border-[#DFD6C7] bg-[#FFFDF9] px-4 py-1 text-xs font-extrabold text-stone-800 shadow-xs">
            Chuẩn bị xuất phát cùng lúc!
          </span>
        </div>
      )}

      {/* Đồng hồ HUD nổi cho chế độ Freeplay Speedcubing */}
      {freeplayOverlay && freeplayOverlay.phase !== 'idle' && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 flex w-max max-w-[calc(100%-24px)] -translate-x-1/2 flex-col items-center gap-1 rounded-2xl border border-[#DFD6C7] bg-[#FFFDF9]/95 px-4 py-2 text-center shadow-md backdrop-blur-md sm:px-5 sm:py-2.5">
          <div className="flex items-center gap-2">
            <Timer
              className={`h-4 w-4 ${
                freeplayOverlay.phase === 'ready'
                  ? 'text-teal-600'
                  : freeplayOverlay.phase === 'running'
                    ? 'animate-spin text-amber-600'
                    : 'text-amber-600'
              }`}
            />
            <span
              className={`font-mono text-2xl font-black tracking-wider sm:text-3xl ${
                freeplayOverlay.phase === 'ready'
                  ? 'text-teal-700'
                  : freeplayOverlay.phase === 'running'
                    ? 'text-stone-800'
                    : freeplayOverlay.phase === 'finished'
                      ? 'text-amber-700'
                      : 'text-stone-500'
              }`}
            >
              {formatTimerMs(freeplayOverlay.elapsedMs)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-bold">
            {freeplayOverlay.phase === 'scrambling' && (
              <span className="text-amber-700">Đang xáo khối chuẩn WCA...</span>
            )}
            {freeplayOverlay.phase === 'ready' && (
              <span className="text-teal-700">
                Quan sát (Inspection): Vuốt tầng đầu tiên để bắt đầu bấm giờ!
              </span>
            )}
            {freeplayOverlay.phase === 'running' && (
              <span className="text-stone-600">Đang tính giờ — tự dừng khi giải xong 100%</span>
            )}
            {freeplayOverlay.phase === 'finished' && (
              <span className="flex items-center gap-1 text-amber-700">
                {freeplayOverlay.isNewPb && <Trophy className="h-3.5 w-3.5 text-amber-600" />}
                {freeplayOverlay.isNewPb ? 'KỶ LỤC CÁ NHÂN MỚI (NEW PB)!' : 'Hoàn thành lượt giải!'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Thanh điều khiển Hướng dẫn giải nổi trực tiếp trên sân khấu 3D */}
      {guidedOverlay && totalGuidedSteps > 0 && !isPaintMode && (
        <div className="absolute right-3 bottom-3 left-3 mx-auto flex max-w-2xl flex-col gap-2 rounded-2xl border border-[#DFD6C7] bg-[#FFFDF9]/95 px-3.5 py-2.5 shadow-md backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded-md bg-amber-100 px-2 py-0.5 font-mono font-bold text-amber-800">
                {guidedOverlay.stepCursor}/{totalGuidedSteps}
              </span>
              {isGuidedFinished ? (
                <span className="truncate font-bold text-teal-700">
                  Đã giải hoàn tất khối {cubeSize}×{cubeSize}!
                </span>
              ) : (
                activeGuidedStep && (
                  <span className="truncate font-medium text-stone-700">
                    <strong className="mr-1.5 font-mono text-amber-700">
                      [{activeGuidedStep.token}]
                    </strong>
                    {activeGuidedStep.moveExplanation}
                  </span>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <Gauge className="h-3.5 w-3.5 text-teal-600" />
              <input
                type="range"
                min={0.5}
                max={3}
                step={0.25}
                value={guidedOverlay.speedMultiplier}
                onChange={(e) => guidedOverlay.onChangeSpeed(Number(e.target.value))}
                className="h-1.5 w-20 cursor-pointer accent-amber-600"
              />
              <span className="w-8 font-mono text-[11px] font-bold text-amber-700">
                {guidedOverlay.speedMultiplier}x
              </span>
            </div>
          </div>

          {guidedOverlay.practiceHint && !isGuidedFinished && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900">
              {guidedOverlay.practiceHint}
            </div>
          )}

          <div className="grid grid-cols-4 gap-1.5 sm:flex sm:items-center sm:justify-center sm:gap-2">
            <button
              type="button"
              onClick={guidedOverlay.onRestartSolution}
              disabled={guidedOverlay.stepCursor === 0 && !guidedOverlay.isPlaying}
              className="flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#F5EFE6] px-2 py-1.5 text-[11px] font-bold text-stone-700 transition hover:bg-[#EDE4D5] disabled:opacity-40 sm:px-2.5 sm:text-xs"
            >
              <SkipBack className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Đầu</span>
            </button>

            <button
              type="button"
              onClick={guidedOverlay.onPrevStep}
              disabled={
                guidedOverlay.stepCursor === 0 ||
                guidedOverlay.isEngineBusy ||
                guidedOverlay.isPlaying
              }
              className="flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#F5EFE6] px-2 py-1.5 text-[11px] font-bold text-stone-700 transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-40 sm:px-3 sm:text-xs"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" />
              <span className="truncate">Trước</span>
            </button>

            <button
              type="button"
              onClick={guidedOverlay.onTogglePlay}
              disabled={isGuidedFinished}
              className={`flex min-h-[34px] items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-extrabold transition disabled:opacity-40 sm:px-4 sm:text-xs ${
                guidedOverlay.isPlaying
                  ? 'border-amber-500 bg-amber-100 text-amber-800'
                  : 'border-teal-600 bg-teal-600 text-white hover:bg-teal-700'
              }`}
            >
              {guidedOverlay.isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Dừng</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Tự chạy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={guidedOverlay.onNextStep}
              disabled={
                isGuidedFinished || guidedOverlay.isEngineBusy || guidedOverlay.isPlaying
              }
              className="flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-[#E6DFD3] bg-[#F5EFE6] px-2 py-1.5 text-[11px] font-bold text-stone-700 transition hover:border-teal-500 hover:bg-teal-50 disabled:opacity-40 sm:px-3 sm:text-xs"
            >
              <span className="truncate">Tiếp</span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
