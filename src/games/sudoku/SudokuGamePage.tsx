import type { User } from '@supabase/supabase-js'
import { Hash, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../../contexts/useAuth'
import { fireCelebrationConfetti } from '../../lib/confetti'
import { soundManager } from '../../lib/sound'
import {
  SUDOKU_DIFFICULTIES,
  SUDOKU_DIFFICULTY_META,
  clearPeerNotes,
  cloneNotesGrid,
  cloneSudokuGrid,
  createEmptyNotesGrid,
  findInvalidSudokuCells,
  generateSudokuPuzzle,
  isSudokuCompletelySolved,
  loadLocalSudokuStats,
  recordLocalSudokuSolve,
  toggleNoteDigit,
} from '../../lib/sudoku'
import type {
  LocalSudokuStats,
  SudokuCoord,
  SudokuDifficulty,
  SudokuHistorySnapshot,
  SudokuNotesGrid,
  SudokuPuzzleData,
} from '../../lib/sudoku'
import { fetchSudokuModeRecords, submitSudokuSolveScore } from '../../lib/supabase'
import type { PlayerProfile, SubmitScoreReward } from '../../lib/supabase'
import { SudokuBoard9x9 } from './components/SudokuBoard9x9'
import { SudokuControlPanel } from './components/SudokuControlPanel'
import { SudokuStatsBar } from './components/SudokuStatsBar'

const MAX_MISTAKES = 3
const MAX_HINTS = 2

interface ExtendedHistoryItem extends SudokuHistorySnapshot {
  hintedKeys: string[]
}

export function SudokuGamePage() {
  const { user, profile, isConfigured, signInWithGoogle, setProfileImmediate } = useAuth()

  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('easy')
  const [puzzleData, setPuzzleData] = useState<SudokuPuzzleData>(() =>
    generateSudokuPuzzle('easy'),
  )
  const [values, setValues] = useState<number[][]>(() => cloneSudokuGrid(puzzleData.puzzle))
  const [notes, setNotes] = useState<SudokuNotesGrid>(() => createEmptyNotesGrid())
  const [hintedCells, setHintedCells] = useState<Set<string>>(() => new Set())
  const [history, setHistory] = useState<ExtendedHistoryItem[]>([])

  const [selectedCell, setSelectedCell] = useState<SudokuCoord | null>({ row: 4, col: 4 })
  const [isNotesMode, setIsNotesMode] = useState<boolean>(false)
  const [mistakes, setMistakes] = useState<number>(0)
  const [hintsUsed, setHintsUsed] = useState<number>(0)

  const [isStarted, setIsStarted] = useState<boolean>(false)
  const [isPaused, setIsPaused] = useState<boolean>(false)
  const [isSolved, setIsSolved] = useState<boolean>(false)
  const [isGameOver, setIsGameOver] = useState<boolean>(false)
  const [elapsedMs, setElapsedMs] = useState<number>(0)

  const [isSoundEnabled, setIsSoundEnabled] = useState<boolean>(() => soundManager.isEnabled())
  const [localStats, setLocalStats] = useState<LocalSudokuStats>(() => loadLocalSudokuStats())
  const [serverSrMs, setServerSrMs] = useState<number | null>(null)
  const [serverUserPbMs, setServerUserPbMs] = useState<number | null>(null)

  const [isSubmittingScore, setIsSubmittingScore] = useState<boolean>(false)
  const [lastReward, setLastReward] = useState<SubmitScoreReward | null>(null)
  const [achievedLocalPb, setAchievedLocalPb] = useState<boolean>(false)

  // Refs chính xác cho bộ bấm giờ có hỗ trợ Tạm dừng / Tiếp tục
  const accumulatedMsRef = useRef<number>(0)
  const activeRunStartPerfRef = useRef<number | null>(null)
  const userRef = useRef<User | null>(user)
  const profileRef = useRef<PlayerProfile | null>(profile)
  const setProfileImmediateRef = useRef(setProfileImmediate)
  const serverSrMsRef = useRef<number | null>(null)
  const effectivePbMsRef = useRef<number | null>(null)

  useEffect(() => {
    userRef.current = user
    profileRef.current = profile
    setProfileImmediateRef.current = setProfileImmediate
  }, [profile, setProfileImmediate, user])

  const effectivePbMs = useMemo(() => {
    const localPb = localStats.pbByDifficulty[difficulty]
    if (serverUserPbMs !== null && localPb !== null) {
      return Math.min(serverUserPbMs, localPb)
    }
    return serverUserPbMs ?? localPb
  }, [difficulty, localStats.pbByDifficulty, serverUserPbMs])

  useEffect(() => {
    serverSrMsRef.current = serverSrMs
    effectivePbMsRef.current = effectivePbMs
  }, [effectivePbMs, serverSrMs])

  // Tải Kỷ lục Server (SR) & Kỷ lục Cá nhân (PB) của độ khó đang chọn
  useEffect(() => {
    let cancelled = false
    void fetchSudokuModeRecords(difficulty, user?.id ?? null).then((res) => {
      if (cancelled) return
      setServerSrMs(res.srTimeMs)
      setServerUserPbMs(res.userPbTimeMs)
    })
    return () => {
      cancelled = true
    }
  }, [difficulty, user?.id])

  // Chạy đồng hồ bấm giờ tự động khi ván đấu đã nhấn Bắt đầu (không tạm dừng, chưa thắng/thua)
  useEffect(() => {
    if (!isStarted || isPaused || isSolved || isGameOver) {
      if (activeRunStartPerfRef.current !== null) {
        accumulatedMsRef.current += Math.max(
          0,
          performance.now() - activeRunStartPerfRef.current,
        )
        activeRunStartPerfRef.current = null
      }
      return
    }

    activeRunStartPerfRef.current = performance.now()
    let rafId = 0

    const tick = () => {
      if (activeRunStartPerfRef.current !== null) {
        const cur =
          accumulatedMsRef.current +
          Math.max(0, performance.now() - activeRunStartPerfRef.current)
        setElapsedMs(cur)
      }
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      if (activeRunStartPerfRef.current !== null) {
        accumulatedMsRef.current += Math.max(
          0,
          performance.now() - activeRunStartPerfRef.current,
        )
        activeRunStartPerfRef.current = null
      }
      cancelAnimationFrame(rafId)
    }
  }, [isGameOver, isPaused, isSolved, isStarted, puzzleData])

  const readExactElapsedMs = useCallback((): number => {
    let total = accumulatedMsRef.current
    if (activeRunStartPerfRef.current !== null) {
      total += Math.max(0, performance.now() - activeRunStartPerfRef.current)
    }
    return Math.max(100, Math.round(total))
  }, [])

  const resetToStandbyWithPuzzle = useCallback((nextPuzzle: SudokuPuzzleData) => {
    accumulatedMsRef.current = 0
    activeRunStartPerfRef.current = null
    setPuzzleData(nextPuzzle)
    setValues(cloneSudokuGrid(nextPuzzle.puzzle))
    setNotes(createEmptyNotesGrid())
    setHintedCells(new Set())
    setHistory([])
    setMistakes(0)
    setHintsUsed(0)
    setIsStarted(false)
    setIsPaused(false)
    setIsSolved(false)
    setIsGameOver(false)
    setElapsedMs(0)
    setLastReward(null)
    setAchievedLocalPb(false)
    setIsSubmittingScore(false)
  }, [])

  const handleStartGame = useCallback(() => {
    if (isStarted || isSolved || isGameOver) return
    accumulatedMsRef.current = 0
    activeRunStartPerfRef.current = performance.now()
    setElapsedMs(0)
    setIsPaused(false)
    setIsStarted(true)
    soundManager.playGameStart()
  }, [isGameOver, isSolved, isStarted])

  const handleResumeGame = useCallback(() => {
    if (!isStarted || isSolved || isGameOver) return
    setIsPaused(false)
    soundManager.playGameStart()
  }, [isGameOver, isSolved, isStarted])

  const handleSelectDifficulty = useCallback(
    (nextDiff: SudokuDifficulty) => {
      setDifficulty(nextDiff)
      const generated = generateSudokuPuzzle(nextDiff)
      resetToStandbyWithPuzzle(generated)
    },
    [resetToStandbyWithPuzzle],
  )

  const handleNewPuzzle = useCallback(() => {
    const generated = generateSudokuPuzzle(difficulty)
    resetToStandbyWithPuzzle(generated)
  }, [difficulty, resetToStandbyWithPuzzle])

  const handleReplaySamePuzzle = useCallback(() => {
    resetToStandbyWithPuzzle({
      puzzle: cloneSudokuGrid(puzzleData.puzzle),
      solution: cloneSudokuGrid(puzzleData.solution),
      difficulty: puzzleData.difficulty,
      givenCount: puzzleData.givenCount,
    })
  }, [puzzleData, resetToStandbyWithPuzzle])

  const handleToggleSound = useCallback(() => {
    const next = soundManager.toggle()
    setIsSoundEnabled(next)
  }, [])

  const handleTogglePause = useCallback(() => {
    if (!isStarted || isSolved || isGameOver) return
    setIsPaused((prev) => {
      const nextPaused = !prev
      if (!nextPaused) {
        soundManager.playGameStart()
      } else {
        soundManager.playTurnClick({ isFast: true })
      }
      return nextPaused
    })
  }, [isGameOver, isSolved, isStarted])

  const invalidCells = useMemo(
    () => findInvalidSudokuCells(values, puzzleData.solution),
    [puzzleData.solution, values],
  )

  // Đếm số lượng từng chữ số 1..9 đã được điền đúng trên bảng (ẩn về 0 khi chưa nhấn Bắt đầu)
  const digitCounts = useMemo(() => {
    const counts: Record<number, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
      6: 0,
      7: 0,
      8: 0,
      9: 0,
    }
    if (!isStarted) return counts
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const v = values[r][c]
        if (v >= 1 && v <= 9 && v === puzzleData.solution[r][c]) {
          counts[v] = (counts[v] ?? 0) + 1
        }
      }
    }
    return counts
  }, [isStarted, puzzleData.solution, values])

  // Xử lý hoàn thành trọn vẹn 81 ô hợp lệ
  const triggerPuzzleVictory = useCallback(
    (finalHintsUsed: number) => {
      const finalMs = readExactElapsedMs()
      accumulatedMsRef.current = finalMs
      activeRunStartPerfRef.current = null
      setElapsedMs(finalMs)
      setIsSolved(true)
      setIsPaused(false)

      const { updated: updatedLocal, isNewLocalPb } = recordLocalSudokuSolve(
        difficulty,
        finalMs,
      )
      setLocalStats(updatedLocal)

      const prevKnownPb = effectivePbMsRef.current
      const prevKnownSr = serverSrMsRef.current
      const beatKnownPb = prevKnownPb === null || finalMs < prevKnownPb
      const beatKnownSr =
        finalHintsUsed === 0 && (prevKnownSr === null || finalMs < prevKnownSr)

      const activeUser = userRef.current
      if (!activeUser) {
        setAchievedLocalPb(isNewLocalPb)
        if (isNewLocalPb) {
          fireCelebrationConfetti('standard')
          soundManager.playCelebrationFanfare()
        } else {
          fireCelebrationConfetti('standard')
          soundManager.playSolvedChime()
        }
        return
      }

      if (beatKnownSr) {
        fireCelebrationConfetti('grand')
        soundManager.playCelebrationFanfare()
      } else {
        fireCelebrationConfetti('standard')
        soundManager.playCelebrationFanfare()
      }

      setIsSubmittingScore(true)
      void submitSudokuSolveScore({
        user: activeUser,
        prevProfile: profileRef.current,
        difficulty,
        timeMs: finalMs,
        hintsUsed: finalHintsUsed,
        prevPbMs: prevKnownPb,
        prevSrMs: prevKnownSr,
      })
        .then((res) => {
          if (!res) return
          setLastReward(res.reward)
          setProfileImmediateRef.current(res.updatedProfile)

          if (res.reward.isNewPb || beatKnownPb) {
            setServerUserPbMs((cur) => (cur === null ? finalMs : Math.min(cur, finalMs)))
          }
          if (res.reward.isNewSr && finalHintsUsed === 0) {
            setServerSrMs((cur) => (cur === null ? finalMs : Math.min(cur, finalMs)))
            fireCelebrationConfetti('grand')
          }
        })
        .finally(() => {
          setIsSubmittingScore(false)
        })
    },
    [difficulty, readExactElapsedMs],
  )

  const pushHistorySnapshot = useCallback(
    (curVals: number[][], curNotes: SudokuNotesGrid, curHints: Set<string>) => {
      setHistory((prev) => [
        ...prev.slice(-80),
        {
          values: cloneSudokuGrid(curVals),
          notes: cloneNotesGrid(curNotes),
          hintedKeys: Array.from(curHints),
        },
      ])
    },
    [],
  )

  // Nhập chữ số 1..9 (điền chính thức hoặc ghi chú nháp)
  const handleInputDigit = useCallback(
    (digit: number) => {
      if (!isStarted || isPaused || isSolved || isGameOver || !selectedCell) return
      const { row, col } = selectedCell
      const key = `${row}:${col}`

      // Không cho sửa ô đề bài mặc định hoặc ô đã mở bằng Gợi ý
      if (puzzleData.puzzle[row][col] !== 0 || hintedCells.has(key)) return

      // Chế độ Ghi chú nháp (Notes / Bút chì)
      if (isNotesMode) {
        // Nếu ô đang có số điền sai hoặc đang trống mới cho phép ghi nháp
        if (values[row][col] !== 0 && values[row][col] === puzzleData.solution[row][col]) {
          return
        }
        pushHistorySnapshot(values, notes, hintedCells)
        const nextValues = cloneSudokuGrid(values)
        nextValues[row][col] = 0
        const nextNotes = cloneNotesGrid(notes)
        nextNotes[row][col] = toggleNoteDigit(nextNotes[row][col], digit)
        setValues(nextValues)
        setNotes(nextNotes)
        soundManager.playTurnClick({ isFast: true })
        return
      }

      // Điền số chính thức: nếu bấm lại đúng số đang ở ô đó thì xóa ô
      if (values[row][col] === digit) {
        pushHistorySnapshot(values, notes, hintedCells)
        const nextValues = cloneSudokuGrid(values)
        nextValues[row][col] = 0
        setValues(nextValues)
        soundManager.playTurnClick({ isFast: true })
        return
      }

      pushHistorySnapshot(values, notes, hintedCells)
      const nextValues = cloneSudokuGrid(values)
      nextValues[row][col] = digit

      const isCorrect = digit === puzzleData.solution[row][col]
      if (isCorrect) {
        // Khi điền số đúng chính thức: tự động xóa số nháp trùng trên cùng hàng, cột và vùng 3x3
        const cleanedNotes = clearPeerNotes(notes, row, col, digit)
        setValues(nextValues)
        setNotes(cleanedNotes)
        soundManager.playTurnClick()

        if (isSudokuCompletelySolved(nextValues, puzzleData.solution)) {
          triggerPuzzleVictory(hintsUsed)
        }
      } else {
        // Điền sai / trùng hàng cột vùng 3x3: báo đỏ & tính lỗi (quá 3 lần sai -> thua ván)
        const nextNotes = cloneNotesGrid(notes)
        nextNotes[row][col] = 0
        setValues(nextValues)
        setNotes(nextNotes)
        soundManager.playMistakeAlert()

        const nextMistakes = mistakes + 1
        setMistakes(nextMistakes)
        if (nextMistakes > MAX_MISTAKES) {
          setIsGameOver(true)
        }
      }
    },
    [
      hintedCells,
      hintsUsed,
      isGameOver,
      isNotesMode,
      isPaused,
      isSolved,
      isStarted,
      mistakes,
      notes,
      pushHistorySnapshot,
      puzzleData.puzzle,
      puzzleData.solution,
      selectedCell,
      triggerPuzzleVictory,
      values,
    ],
  )

  const handleErase = useCallback(() => {
    if (!isStarted || isPaused || isSolved || isGameOver || !selectedCell) return
    const { row, col } = selectedCell
    const key = `${row}:${col}`
    if (puzzleData.puzzle[row][col] !== 0 || hintedCells.has(key)) return
    if (values[row][col] === 0 && notes[row][col] === 0) return

    pushHistorySnapshot(values, notes, hintedCells)
    const nextValues = cloneSudokuGrid(values)
    nextValues[row][col] = 0
    const nextNotes = cloneNotesGrid(notes)
    nextNotes[row][col] = 0
    setValues(nextValues)
    setNotes(nextNotes)
    soundManager.playTurnClick({ isFast: true })
  }, [
    hintedCells,
    isGameOver,
    isPaused,
    isSolved,
    isStarted,
    notes,
    pushHistorySnapshot,
    puzzleData.puzzle,
    selectedCell,
    values,
  ])

  const handleUndo = useCallback(() => {
    if (!isStarted || isPaused || isSolved || isGameOver || history.length === 0) return
    const last = history[history.length - 1]
    setHistory((prev) => prev.slice(0, -1))
    setValues(last.values)
    setNotes(last.notes)
    setHintedCells(new Set(last.hintedKeys))
    soundManager.playTurnClick({ isFast: true })
  }, [history, isGameOver, isPaused, isSolved, isStarted])

  // Gợi ý (tối đa 2 lần/ván): điền đúng ô đang chọn (hoặc tự tìm ô chưa đúng nếu ô đang chọn đã chuẩn)
  const handleHint = useCallback(() => {
    if (!isStarted || isPaused || isSolved || isGameOver || hintsUsed >= MAX_HINTS) return

    let target: SudokuCoord | null = null
    if (
      selectedCell &&
      puzzleData.puzzle[selectedCell.row][selectedCell.col] === 0 &&
      values[selectedCell.row][selectedCell.col] !==
        puzzleData.solution[selectedCell.row][selectedCell.col]
    ) {
      target = selectedCell
    } else {
      for (let r = 0; r < 9 && !target; r++) {
        for (let c = 0; c < 9; c++) {
          if (values[r][c] !== puzzleData.solution[r][c]) {
            target = { row: r, col: c }
            break
          }
        }
      }
    }

    if (!target) return

    const { row, col } = target
    const correctDigit = puzzleData.solution[row][col]
    pushHistorySnapshot(values, notes, hintedCells)

    const nextValues = cloneSudokuGrid(values)
    nextValues[row][col] = correctDigit
    const cleanedNotes = clearPeerNotes(notes, row, col, correctDigit)
    const nextHinted = new Set(hintedCells)
    nextHinted.add(`${row}:${col}`)
    const nextHintsUsed = hintsUsed + 1

    setSelectedCell({ row, col })
    setValues(nextValues)
    setNotes(cleanedNotes)
    setHintedCells(nextHinted)
    setHintsUsed(nextHintsUsed)
    soundManager.playSolvedChime()

    if (isSudokuCompletelySolved(nextValues, puzzleData.solution)) {
      triggerPuzzleVictory(nextHintsUsed)
    }
  }, [
    hintedCells,
    hintsUsed,
    isGameOver,
    isPaused,
    isSolved,
    isStarted,
    notes,
    pushHistorySnapshot,
    puzzleData.puzzle,
    puzzleData.solution,
    selectedCell,
    triggerPuzzleVictory,
    values,
  ])

  // Phím tắt bàn phím máy tính: Mũi tên, 1–9, Backspace/Delete, N (Notes), Ctrl+Z (Undo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }

      if (!isStarted || isPaused || isSolved || isGameOver) return

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        handleUndo()
        return
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return

      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault()
        setSelectedCell((prev) => {
          const cur = prev ?? { row: 4, col: 4 }
          if (e.key === 'ArrowUp') return { row: (cur.row + 8) % 9, col: cur.col }
          if (e.key === 'ArrowDown') return { row: (cur.row + 1) % 9, col: cur.col }
          if (e.key === 'ArrowLeft') return { row: cur.row, col: (cur.col + 8) % 9 }
          return { row: cur.row, col: (cur.col + 1) % 9 }
        })
        return
      }

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        setIsNotesMode((m) => !m)
        soundManager.playTurnClick({ isFast: true })
        return
      }

      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault()
        handleErase()
        return
      }

      if (/^[1-9]$/.test(e.key)) {
        e.preventDefault()
        handleInputDigit(Number(e.key))
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleErase, handleInputDigit, handleUndo, isGameOver, isPaused, isSolved, isStarted])

  const canEraseCurrent = Boolean(
    isStarted &&
      selectedCell &&
      puzzleData.puzzle[selectedCell.row][selectedCell.col] === 0 &&
      !hintedCells.has(`${selectedCell.row}:${selectedCell.col}`) &&
      (values[selectedCell.row][selectedCell.col] !== 0 ||
        notes[selectedCell.row][selectedCell.col] !== 0),
  )

  return (
    <div className="min-h-[calc(100dvh-136px)] w-full bg-[#FAF7F2] text-stone-800">
      {/* Thanh công cụ phụ của game Sudoku Trí Tuệ */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DFD3] bg-[#F5EFE6]/85 px-3 py-2 backdrop-blur-sm sm:px-5">
        <div className="flex items-center gap-2">
          <Hash className="h-4 w-4 shrink-0 text-amber-600" />
          <span className="text-xs font-extrabold text-stone-800 sm:text-sm">
            Sudoku Trí Tuệ
          </span>
          <span className="hidden text-xs text-stone-500 md:inline">
            • Bảng số 9×9 duy nhất 1 nghiệm • Đua tốc độ PB &amp; SR
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleSound}
            title={isSoundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className={`flex min-h-[32px] items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold transition ${
              isSoundEnabled
                ? 'border-teal-300 bg-teal-50 text-teal-800'
                : 'border-[#E6DFD3] bg-[#FFFDF9] text-stone-500'
            }`}
          >
            {isSoundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-teal-600" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-stone-400" />
            )}
            <span className="hidden sm:inline">Âm thanh</span>
          </button>

          <div className="flex items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FFFDF9] p-1 shadow-2xs">
            {SUDOKU_DIFFICULTIES.map((diff) => (
              <button
                key={diff}
                type="button"
                onClick={() => handleSelectDifficulty(diff)}
                className={`min-h-[30px] rounded-lg px-2.5 py-1 text-xs font-extrabold transition sm:px-3 ${
                  difficulty === diff
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-stone-600 hover:bg-[#F5EFE6] hover:text-stone-800'
                }`}
              >
                {SUDOKU_DIFFICULTY_META[diff].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bố cục chính của game Sudoku 9x9 */}
      <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-4 p-3 sm:p-5 lg:flex-row lg:items-start">
        {/* Cột Trái / Trung tâm: Thanh thông số bấm giờ PB/SR + Bàn cờ 9x9 */}
        <section className="flex min-w-0 flex-1 flex-col gap-3.5">
          <SudokuStatsBar
            difficulty={difficulty}
            elapsedMs={elapsedMs}
            isStarted={isStarted}
            isPaused={isPaused}
            isSolved={isSolved}
            isGameOver={isGameOver}
            pbTimeMs={effectivePbMs}
            srTimeMs={serverSrMs}
            mistakes={mistakes}
            maxMistakes={MAX_MISTAKES}
            hintsUsed={hintsUsed}
            maxHints={MAX_HINTS}
            onStart={handleStartGame}
            onTogglePause={handleTogglePause}
          />

          <SudokuBoard9x9
            difficulty={difficulty}
            puzzle={puzzleData.puzzle}
            values={values}
            notes={notes}
            hintedCells={hintedCells}
            invalidCells={invalidCells}
            selectedCell={selectedCell}
            isStarted={isStarted}
            isPaused={isPaused}
            isGameOver={isGameOver}
            mistakes={mistakes}
            maxMistakes={MAX_MISTAKES}
            onSelectDifficulty={handleSelectDifficulty}
            onSelectCell={(r, c) => {
              if (isStarted && !isPaused && !isGameOver) {
                setSelectedCell({ row: r, col: c })
              }
            }}
            onStart={handleStartGame}
            onResume={handleResumeGame}
            onReplaySamePuzzle={handleReplaySamePuzzle}
            onNewPuzzle={handleNewPuzzle}
          />
        </section>

        {/* Cột Phải: Công cụ Ghi chú / Hoàn tác / Gợi ý & Bàn phím số 1–9 */}
        <aside className="flex w-full min-w-0 shrink-0 flex-col gap-3.5 lg:w-[395px] xl:w-[420px]">
          <SudokuControlPanel
            difficulty={difficulty}
            givenCount={puzzleData.givenCount}
            isNotesMode={isNotesMode}
            canUndo={history.length > 0}
            canErase={canEraseCurrent}
            hintsRemaining={Math.max(0, MAX_HINTS - hintsUsed)}
            maxHints={MAX_HINTS}
            hintsUsed={hintsUsed}
            digitCounts={digitCounts}
            isStarted={isStarted}
            isPaused={isPaused}
            isSolved={isSolved}
            isGameOver={isGameOver}
            elapsedMs={elapsedMs}
            isLoggedIn={Boolean(user)}
            isConfigured={isConfigured}
            isSubmittingScore={isSubmittingScore}
            lastReward={lastReward}
            achievedLocalPb={achievedLocalPb}
            onSelectDifficulty={handleSelectDifficulty}
            onInputDigit={handleInputDigit}
            onToggleNotes={() => setIsNotesMode((m) => !m)}
            onUndo={handleUndo}
            onErase={handleErase}
            onHint={handleHint}
            onNewPuzzle={handleNewPuzzle}
            onReplaySamePuzzle={handleReplaySamePuzzle}
            onSignInGoogle={() => void signInWithGoogle()}
          />
        </aside>
      </div>
    </div>
  )
}
