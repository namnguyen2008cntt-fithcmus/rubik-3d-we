import { Box, GraduationCap, Timer } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActionToolbar } from './components/ActionToolbar'
import { CubeCanvas } from './components/CubeCanvas'
import type { FreeplayTimerPhase } from './components/CubeCanvas'
import { CubeNetPreview } from './components/CubeNetPreview'
import { FreeplayTimerPanel } from './components/FreeplayTimerPanel'
import { GuidedSolverPanel } from './components/GuidedSolverPanel'
import { MoveControls } from './components/MoveControls'
import { MoveHistoryBar } from './components/MoveHistoryBar'
import {
  COLOR_VIETNAMESE_NAME,
  FACE_DEFAULT_COLOR,
  FACE_VIETNAMESE_NAME,
  RubiksCubeEngine,
  computeFreeplayStats,
  createSolvedStateNxN,
  loadSolvesFromStorage,
  saveSolvesToStorage,
  solveCubeNxN,
  validateCubeStateNxN,
} from './lib/cube'
import type {
  CubeEngineSnapshot,
  CubeSize,
  CubeStateNxN,
  FaceName,
  FreeplaySolveRecord,
  MoveNotation,
  SolveResult,
  SolverMode,
  SolvesByCubeSize,
  StickerColor,
} from './lib/cube'

const VALID_KEY_FACES = new Set<string>(['U', 'D', 'L', 'R', 'F', 'B'])
const CUBE_SIZES: CubeSize[] = [2, 3, 4]

type AppMode = 'learn' | 'freeplay'

function cloneStateNxN(state: CubeStateNxN): CubeStateNxN {
  return {
    U: [...state.U],
    D: [...state.D],
    L: [...state.L],
    R: [...state.R],
    F: [...state.F],
    B: [...state.B],
  }
}

export default function App() {
  const [engine] = useState(() => new RubiksCubeEngine(3))
  const [snapshot, setSnapshot] = useState<CubeEngineSnapshot>(() => engine.getSnapshot())

  // Chế độ toàn ứng dụng (Học tập vs Freeplay tính giờ) & Kích thước khối (2x2, 3x3, 4x4)
  const [appMode, setAppMode] = useState<AppMode>('learn')
  const [cubeSize, setCubeSize] = useState<CubeSize>(3)

  // Chế độ Tô màu thủ công (2D Net & 3D Raycast)
  const [isPaintMode, setIsPaintMode] = useState(false)
  const [selectedColor, setSelectedColor] = useState<StickerColor>('W')
  const [centerWarning, setCenterWarning] = useState<string | null>(null)

  // Trạng thái Bộ giải hướng dẫn từng bước (2x2 IDA*, 3x3 CFOP/Kociemba, 4x4 Reduction+Parity)
  const [solverMode, setSolverMode] = useState<SolverMode>('cfop')
  const [isSolvingCompute, setIsSolvingCompute] = useState(false)
  const [solveError, setSolveError] = useState<string | null>(null)
  const [solution, setSolution] = useState<SolveResult | null>(null)
  const [solveStartState, setSolveStartState] = useState<CubeStateNxN | null>(null)
  const [stepCursor, setStepCursor] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [speedMultiplier, setSpeedMultiplier] = useState(1)

  // Trạng thái Freeplay Speedcubing Timer + Lưu trữ localStorage
  const [freeplayPhase, setFreeplayPhase] = useState<FreeplayTimerPhase>('idle')
  const [elapsedMs, setElapsedMs] = useState(0)
  const [scrambleText, setScrambleText] = useState('')
  const [isNewPb, setIsNewPb] = useState(false)
  const [solvesBySize, setSolvesBySize] = useState<SolvesByCubeSize>(() => loadSolvesFromStorage())

  // Refs đồng bộ tức thời cho callback subscribe của Engine 3D (không gây cascading render)
  const appModeRef = useRef<AppMode>(appMode)
  const freeplayPhaseRef = useRef<FreeplayTimerPhase>(freeplayPhase)
  const startTimeRef = useRef<number>(0)
  const scrambleTextRef = useRef<string>('')
  const isWKeyHeldRef = useRef<boolean>(false)

  useEffect(() => {
    appModeRef.current = appMode
  }, [appMode])

  useEffect(() => {
    freeplayPhaseRef.current = freeplayPhase
  }, [freeplayPhase])

  useEffect(() => {
    scrambleTextRef.current = scrambleText
  }, [scrambleText])

  // Đăng ký nhận snapshot từ Engine 3D & tự động điều khiển chuyển pha Freeplay Timer
  useEffect(() => {
    const unsubscribe = engine.subscribe((nextSnap) => {
      setSnapshot(nextSnap)

      if (appModeRef.current !== 'freeplay') return

      const currentPhase = freeplayPhaseRef.current
      const busy = nextSnap.activeMove !== null || nextSnap.queueLength > 0

      // Ngay khi chuỗi Scramble vừa chạy xong -> tự động chuyển sang SẴN SÀNG (Ready)
      if (currentPhase === 'scrambling' && !busy && !nextSnap.isSolved) {
        freeplayPhaseRef.current = 'ready'
        setFreeplayPhase('ready')
        setElapsedMs(0)
      }

      // Ngay khi người chơi xoay hoàn chỉnh 100% khối Rubik -> tự động DỪNG ĐỒNG HỒ ngay lập tức!
      if (currentPhase === 'running' && nextSnap.isSolved && nextSnap.playerMoveCount > 0) {
        const finalMs = Math.max(10, Math.round(performance.now() - startTimeRef.current))
        freeplayPhaseRef.current = 'finished'
        setFreeplayPhase('finished')
        setElapsedMs(finalMs)

        const sz = nextSnap.size
        const newRecord: FreeplaySolveRecord = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          cubeSize: sz,
          timeMs: finalMs,
          moveCount: nextSnap.playerMoveCount,
          scramble: scrambleTextRef.current,
          createdAt: new Date().toISOString(),
        }

        setSolvesBySize((prev) => {
          const prevList = prev[sz]
          const prevStats = computeFreeplayStats(prevList)
          const achievedPb = prevStats.pbMs === null || finalMs < prevStats.pbMs
          setIsNewPb(achievedPb)

          const updated: SolvesByCubeSize = {
            ...prev,
            [sz]: [newRecord, ...prevList],
          }
          saveSolvesToStorage(updated)
          return updated
        })
      }
    })

    return () => {
      unsubscribe()
    }
  }, [engine])

  // Vòng lặp cập nhật hiển thị đồng hồ 00:00.00 mượt 60fps khi đang chạy
  useEffect(() => {
    if (freeplayPhase !== 'running') return

    let rafId = 0
    const tick = () => {
      setElapsedMs(Math.max(0, performance.now() - startTimeRef.current))
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [freeplayPhase])

  const isEngineBusy = snapshot.activeMove !== null || snapshot.queueLength > 0

  const validation = useMemo(() => validateCubeStateNxN(snapshot.state54), [snapshot.state54])

  const clearActiveSolution = useCallback(() => {
    setIsPlaying(false)
    setSolution(null)
    setSolveStartState(null)
    setStepCursor(0)
    setSolveError(null)
  }, [])

  const resetFreeplayTimer = useCallback(() => {
    freeplayPhaseRef.current = 'idle'
    setFreeplayPhase('idle')
    setElapsedMs(0)
    setScrambleText('')
    setIsNewPb(false)
  }, [])

  // Chuyển kích thước khối 2x2 / 3x3 / 4x4
  const handleSelectCubeSize = useCallback(
    (newSize: CubeSize) => {
      if (newSize === cubeSize) return
      setIsPaintMode(false)
      setCenterWarning(null)
      clearActiveSolution()
      resetFreeplayTimer()
      setCubeSize(newSize)
      engine.setSize(newSize)
    },
    [clearActiveSolution, cubeSize, engine, resetFreeplayTimer],
  )

  // Chuyển chế độ Học tập <-> Freeplay tính giờ
  const handleSelectAppMode = useCallback(
    (mode: AppMode) => {
      if (mode === appMode) return
      setIsPaintMode(false)
      setCenterWarning(null)
      clearActiveSolution()
      resetFreeplayTimer()
      setAppMode(mode)
      engine.reset()
    },
    [appMode, clearActiveSolution, engine, resetFreeplayTimer],
  )

  // Thực hiện 1 nước xoay của người chơi (tự động kích hoạt đồng hồ ở nước đầu tiên nếu đang Sẵn sàng!)
  const triggerPlayerMove = useCallback(
    (notation: MoveNotation) => {
      if (isPaintMode || isPlaying) return
      if (appModeRef.current === 'freeplay' && freeplayPhaseRef.current === 'scrambling') {
        return
      }

      if (solution) {
        clearActiveSolution()
      }

      if (appModeRef.current === 'freeplay' && freeplayPhaseRef.current === 'ready') {
        startTimeRef.current = performance.now()
        freeplayPhaseRef.current = 'running'
        setFreeplayPhase('running')
        setElapsedMs(0)
        setIsNewPb(false)
        engine.clearHistoryOnly()
      }

      engine.enqueueMove(notation, undefined, 'player')
    },
    [clearActiveSolution, engine, isPaintMode, isPlaying, solution],
  )

  // Scramble (dùng chung cho cả nút Scramble trên Toolbar lẫn nút New Scramble trong Freeplay)
  const handleScramble = useCallback(() => {
    setIsPaintMode(false)
    setCenterWarning(null)
    clearActiveSolution()

    if (appModeRef.current === 'freeplay') {
      engine.reset()
      const moves = engine.scramble()
      const scrStr = moves.join(' ')
      scrambleTextRef.current = scrStr
      setScrambleText(scrStr)
      setIsNewPb(false)
      setElapsedMs(0)
      freeplayPhaseRef.current = 'scrambling'
      setFreeplayPhase('scrambling')
    } else {
      engine.scramble()
    }
  }, [clearActiveSolution, engine])

  const handleReset = useCallback(() => {
    setIsPaintMode(false)
    setCenterWarning(null)
    clearActiveSolution()
    resetFreeplayTimer()
    engine.reset()
  }, [clearActiveSolution, engine, resetFreeplayTimer])

  const handleTogglePaintMode = useCallback(() => {
    setCenterWarning(null)
    setSolveError(null)
    if (!isPaintMode) {
      clearActiveSolution()
      resetFreeplayTimer()
      setAppMode('learn')
      engine.setState54(engine.getSnapshot().state54)
      setIsPaintMode(true)
    } else {
      setIsPaintMode(false)
    }
  }, [clearActiveSolution, engine, isPaintMode, resetFreeplayTimer])

  const handlePaintSticker = useCallback(
    (face: FaceName, index: number) => {
      if (!isPaintMode) return
      // Chỉ khối 3x3 mới có 6 viên tâm cố định ở ô số 4
      if (cubeSize === 3 && index === 4) {
        const fixedColor = FACE_DEFAULT_COLOR[face]
        setCenterWarning(
          `Viên tâm mặt ${FACE_VIETNAMESE_NAME[face]} trên khối 3×3 luôn cố định là màu ${COLOR_VIETNAMESE_NAME[fixedColor]}.`,
        )
        return
      }
      setCenterWarning(null)
      setSolveError(null)

      const next = cloneStateNxN(engine.getSnapshot().state54)
      next[face][index] = selectedColor
      engine.setState54(next)
    },
    [cubeSize, engine, isPaintMode, selectedColor],
  )

  const handleFillSolvedInPaint = useCallback(() => {
    setCenterWarning(null)
    setSolveError(null)
    engine.setState54(createSolvedStateNxN(cubeSize))
  }, [cubeSize, engine])

  const handleChangeSolverMode = useCallback(
    (mode: SolverMode) => {
      setSolverMode(mode)
      if (solution) {
        clearActiveSolution()
      }
    },
    [clearActiveSolution, solution],
  )

  // Giải khối 2x2 / 3x3 / 4x4
  const handleSolve = useCallback(() => {
    setIsPlaying(false)
    setCenterWarning(null)
    setSolveError(null)

    const currentState = cloneStateNxN(engine.getSnapshot().state54)
    const check = validateCubeStateNxN(currentState)
    if (!check.valid) {
      setIsPaintMode(true)
      setSolveError(check.errors[0] ?? 'Trạng thái màu chưa hợp lệ.')
      return
    }

    setIsPaintMode(false)
    setIsSolvingCompute(true)

    window.setTimeout(() => {
      try {
        const result = solveCubeNxN(currentState, solverMode)
        setSolveStartState(currentState)
        setSolution(result)
        setStepCursor(0)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể giải trạng thái Rubik này.'
        setSolveError(msg)
      } finally {
        setIsSolvingCompute(false)
      }
    }, 20)
  }, [engine, solverMode])

  const stepDurationMs = useMemo(
    () => Math.max(65, Math.round(220 / speedMultiplier)),
    [speedMultiplier],
  )

  const handleNextStep = useCallback(() => {
    if (!solution || isEngineBusy || stepCursor >= solution.steps.length) return
    const step = solution.steps[stepCursor]
    engine.enqueueMoves(step.atomicMoves, stepDurationMs, 'solver')
    setStepCursor((c) => c + 1)
  }, [engine, isEngineBusy, solution, stepCursor, stepDurationMs])

  const handlePrevStep = useCallback(() => {
    if (!solution || isEngineBusy || stepCursor <= 0) return
    const prevStep = solution.steps[stepCursor - 1]
    engine.enqueueMoves(prevStep.inverseAtomicMoves, stepDurationMs, 'solver')
    setStepCursor((c) => c - 1)
  }, [engine, isEngineBusy, solution, stepCursor, stepDurationMs])

  const handleTogglePlay = useCallback(() => {
    if (!solution || solution.alreadySolved) return
    if (stepCursor >= solution.steps.length) return
    setIsPlaying((prev) => !prev)
  }, [solution, stepCursor])

  const handleRestartSolution = useCallback(() => {
    if (!solveStartState) return
    setIsPlaying(false)
    engine.setState54(solveStartState)
    setStepCursor(0)
  }, [engine, solveStartState])

  // Vòng lặp điều phối Auto Play cho chế độ Học tập (2x2, 3x3, 4x4)
  useEffect(() => {
    if (!isPlaying || !solution || stepCursor >= solution.steps.length || isEngineBusy) {
      return
    }

    const pauseBetweenSteps = Math.max(55, Math.round(175 / speedMultiplier))
    const timer = window.setTimeout(() => {
      const step = solution.steps[stepCursor]
      if (!step) return
      engine.enqueueMoves(step.atomicMoves, stepDurationMs, 'solver')
      const nextCursor = stepCursor + 1
      setStepCursor(nextCursor)
      if (nextCursor >= solution.steps.length) {
        setIsPlaying(false)
      }
    }, pauseBetweenSteps)

    return () => window.clearTimeout(timer)
  }, [engine, isEngineBusy, isPlaying, solution, speedMultiplier, stepCursor, stepDurationMs])

  // Quản lý xóa lịch sử Freeplay theo từng kích thước khối
  const handleDeleteSolve = useCallback(
    (id: string) => {
      setSolvesBySize((prev) => {
        const updated: SolvesByCubeSize = {
          ...prev,
          [cubeSize]: prev[cubeSize].filter((item) => item.id !== id),
        }
        saveSolvesToStorage(updated)
        return updated
      })
    },
    [cubeSize],
  )

  const handleClearSolves = useCallback(() => {
    setSolvesBySize((prev) => {
      const updated: SolvesByCubeSize = {
        ...prev,
        [cubeSize]: [],
      }
      saveSolvesToStorage(updated)
      return updated
    })
    setIsNewPb(false)
  }, [cubeSize])

  // Phím tắt bàn phím: U D L R F B (+Shift = ngược chiều; trên 4x4 giữ phím W + Phím = xoay lớp rộng Uw/Dw/Lw/Rw/Fw/Bw!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toUpperCase() === 'W') {
        isWKeyHeldRef.current = true
        return
      }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (isPaintMode || isPlaying) return

      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }

      const upper = e.key.toUpperCase()
      if (!VALID_KEY_FACES.has(upper)) return

      e.preventDefault()
      const face = upper as FaceName
      const useWide = cubeSize === 4 && isWKeyHeldRef.current
      const base = useWide ? `${face}w` : face
      const notation = (e.shiftKey ? `${base}'` : base) as MoveNotation
      triggerPlayerMove(notation)
    }

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.toUpperCase() === 'W') {
        isWKeyHeldRef.current = false
      }
    }

    const onBlur = () => {
      isWKeyHeldRef.current = false
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [cubeSize, isPaintMode, isPlaying, triggerPlayerMove])

  const guidedOverlay =
    appMode === 'learn' && solution && !solution.alreadySolved && solution.steps.length > 0
      ? {
          solution,
          stepCursor,
          isPlaying,
          isEngineBusy,
          speedMultiplier,
          onChangeSpeed: setSpeedMultiplier,
          onPrevStep: handlePrevStep,
          onNextStep: handleNextStep,
          onTogglePlay: handleTogglePlay,
          onRestartSolution: handleRestartSolution,
        }
      : null

  const freeplayOverlay =
    appMode === 'freeplay'
      ? {
          phase: freeplayPhase,
          elapsedMs,
          isNewPb,
        }
      : null

  return (
    <div className="flex h-dvh w-full flex-col overflow-x-hidden overflow-y-auto bg-slate-950 text-slate-100 lg:overflow-hidden">
      {/* Thanh điều hướng trên cùng: Chọn kích thước 2x2 / 3x3 / 4x4 & Chuyển chế độ Học tập / Freeplay */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-950/90 px-4 py-2.5 backdrop-blur-md sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/20">
            <Box className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-bold tracking-tight text-white sm:text-lg">
                Rubik 3D Web
              </h1>
              <span className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
                Sprint 3 • 2×2 / 3×3 / 4×4 &amp; Timer
              </span>
            </div>
          </div>
        </div>

        {/* Bộ chọn kích thước khối 2x2 | 3x3 | 4x4 */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
            {CUBE_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => handleSelectCubeSize(sz)}
                className={`rounded-lg px-3 py-1 text-xs font-extrabold transition ${
                  cubeSize === sz
                    ? 'bg-cyan-500 text-slate-950 shadow-sm shadow-cyan-500/40'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {sz}×{sz}
              </button>
            ))}
          </div>

          {/* Bộ chuyển chế độ Học tập (Guided Solver) <-> Freeplay (Tính giờ) */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
            <button
              type="button"
              onClick={() => handleSelectAppMode('learn')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                appMode === 'learn'
                  ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-500/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5 shrink-0" />
              <span>Học tập (Solver)</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectAppMode('freeplay')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                appMode === 'freeplay'
                  ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-500/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Timer className="h-3.5 w-3.5 shrink-0" />
              <span>Freeplay (Tính giờ)</span>
            </button>
          </div>
        </div>
      </header>

      {/* Bố cục chính */}
      <main className="mx-auto flex w-full max-w-[1500px] min-w-0 flex-1 flex-col gap-3.5 p-3.5 sm:p-4 lg:min-h-0 lg:flex-row">
        {/* Sân khấu trung tâm */}
        <section className="flex min-h-[430px] min-w-0 flex-1 flex-col gap-3 lg:min-h-0">
          <ActionToolbar
            cubeSize={cubeSize}
            appMode={appMode}
            onScramble={handleScramble}
            onReset={handleReset}
            isPaintMode={isPaintMode}
            onTogglePaintMode={handleTogglePaintMode}
            isSolved={snapshot.isSolved}
            queueLength={snapshot.queueLength}
            activeMove={snapshot.activeMove}
            moveCount={snapshot.history.length}
          />

          <div className="min-h-[340px] flex-1">
            <CubeCanvas
              engine={engine}
              cubeSize={cubeSize}
              isPaintMode={isPaintMode}
              onPaintSticker={handlePaintSticker}
              guidedOverlay={guidedOverlay}
              freeplayOverlay={freeplayOverlay}
            />
          </div>

          <MoveHistoryBar history={snapshot.history} activeMove={snapshot.activeMove} />
        </section>

        {/* Bảng điều khiển bên phải */}
        <aside className="flex w-full min-w-0 shrink-0 flex-col gap-3 overflow-x-hidden lg:w-[415px] lg:overflow-y-auto lg:pr-1 xl:w-[445px]">
          {appMode === 'freeplay' ? (
            <>
              <FreeplayTimerPanel
                cubeSize={cubeSize}
                phase={freeplayPhase}
                elapsedMs={elapsedMs}
                playerMoves={snapshot.playerMoveCount}
                scrambleText={scrambleText}
                isNewPb={isNewPb}
                solves={solvesBySize[cubeSize]}
                onNewScramble={handleScramble}
                onDeleteSolve={handleDeleteSolve}
                onClearSolves={handleClearSolves}
              />

              <MoveControls
                cubeSize={cubeSize}
                onMove={triggerPlayerMove}
                activeMove={snapshot.activeMove}
                disabled={freeplayPhase === 'scrambling'}
              />

              <CubeNetPreview state54={snapshot.state54} />
            </>
          ) : (
            <>
              <GuidedSolverPanel
                cubeSize={cubeSize}
                solverMode={solverMode}
                onChangeSolverMode={handleChangeSolverMode}
                onSolve={handleSolve}
                canSolve={validation.valid && !isEngineBusy}
                isSolvingCompute={isSolvingCompute}
                solveError={solveError}
                solution={solution}
                stepCursor={stepCursor}
                isPlaying={isPlaying}
                isEngineBusy={isEngineBusy}
                speedMultiplier={speedMultiplier}
                onChangeSpeed={setSpeedMultiplier}
                onPrevStep={handlePrevStep}
                onNextStep={handleNextStep}
                onTogglePlay={handleTogglePlay}
                onRestartSolution={handleRestartSolution}
              />

              <CubeNetPreview
                state54={snapshot.state54}
                isPaintMode={isPaintMode}
                selectedColor={selectedColor}
                onSelectColor={setSelectedColor}
                onPaintSticker={handlePaintSticker}
                onFillSolved={handleFillSolvedInPaint}
                validation={validation}
                centerWarning={centerWarning}
              />

              <MoveControls
                cubeSize={cubeSize}
                onMove={triggerPlayerMove}
                activeMove={snapshot.activeMove}
                disabled={isPaintMode || isPlaying}
              />
            </>
          )}
        </aside>
      </main>
    </div>
  )
}
