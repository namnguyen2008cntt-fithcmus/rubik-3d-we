import type { User } from '@supabase/supabase-js'
import { Box, GraduationCap, Swords, Timer } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MatchChat } from '../../components/MatchChat'
import { useAuth } from '../../contexts/useAuth'
import { fireCelebrationConfetti } from '../../lib/confetti'
import {
  COLOR_VIETNAMESE_NAME,
  FACE_DEFAULT_COLOR,
  FACE_VIETNAMESE_NAME,
  RubiksCubeEngine,
  areCubeStatesEqual,
  computeFreeplayStats,
  createSolvedStateNxN,
  getInverseMove,
  loadSolvesFromStorage,
  saveSolvesToStorage,
  solveCubeNxN,
  validateCubeStateNxN,
} from '../../lib/cube'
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
} from '../../lib/cube'
import {
  cancelWaitingMatch,
  claimMatchTimeoutRpc,
  createPrivateMatch,
  cubeTypeToCubeSize,
  fetchMatchById,
  fetchProfileByUserId,
  findOrCreateQuickMatch,
  joinMatchByRoomCode,
  submitMatchSolveRpc,
  subscribeToMatchRealtime,
} from '../../lib/matchmaking'
import type { RubikOnlineMatch } from '../../lib/matchmaking'
import { soundManager } from '../../lib/sound'
import { submitRubikFreeplayScore } from '../../lib/supabase'
import type { PlayerProfile, SubmitScoreReward } from '../../lib/supabase'
import { ActionToolbar } from './components/ActionToolbar'
import { CelebrationBanner } from './components/CelebrationBanner'
import type { CelebrationEventData } from './components/CelebrationBanner'
import { CubeCanvas } from './components/CubeCanvas'
import type { FreeplayTimerPhase } from './components/CubeCanvas'
import { CubeNetPreview } from './components/CubeNetPreview'
import { FreeplayTimerPanel } from './components/FreeplayTimerPanel'
import { GuidedSolverPanel } from './components/GuidedSolverPanel'
import { MoveControls } from './components/MoveControls'
import { MoveHistoryBar } from './components/MoveHistoryBar'
import { OnlineArenaPanel, OpponentStatusBar } from './components/OnlineArenaPanel'
import type { OnlineArenaStage } from './components/OnlineArenaPanel'

const VALID_KEY_FACES = new Set<string>(['U', 'D', 'L', 'R', 'F', 'B'])
const CUBE_SIZES: CubeSize[] = [2, 3, 4]
const ONLINE_TIMEOUT_DURATION_MS = 180_000 // 3 phút (180 giây)

type AppMode = 'learn' | 'freeplay' | 'online'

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

export function RubikGamePage() {
  const { user, profile, isConfigured, signInWithGoogle, refreshProfile, setProfileImmediate } =
    useAuth()

  const [engine] = useState(() => new RubiksCubeEngine(3))
  const [snapshot, setSnapshot] = useState<CubeEngineSnapshot>(() => engine.getSnapshot())
  const [isSoundEnabled, setIsSoundEnabled] = useState<boolean>(() => soundManager.isEnabled())

  const [appMode, setAppMode] = useState<AppMode>('learn')
  const [cubeSize, setCubeSize] = useState<CubeSize>(3)

  // Tô màu thủ công & Bộ giải Học tập
  const [isPaintMode, setIsPaintMode] = useState(false)
  const [selectedColor, setSelectedColor] = useState<StickerColor>('W')
  const [centerWarning, setCenterWarning] = useState<string | null>(null)

  const [solverMode, setSolverMode] = useState<SolverMode>('cfop')
  const [isSolvingCompute, setIsSolvingCompute] = useState(false)
  const [solveError, setSolveError] = useState<string | null>(null)
  const [solution, setSolution] = useState<SolveResult | null>(null)
  const [solveStartState, setSolveStartState] = useState<CubeStateNxN | null>(null)
  const [stepCursor, setStepCursor] = useState(0)
  const [practiceHint, setPracticeHint] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [speedMultiplier, setSpeedMultiplier] = useState(1)

  // Freeplay tính giờ cá nhân
  const [freeplayPhase, setFreeplayPhase] = useState<FreeplayTimerPhase>('idle')
  const [elapsedMs, setElapsedMs] = useState(0)
  const [scrambleText, setScrambleText] = useState('')
  const [isNewPb, setIsNewPb] = useState(false)
  const [solvesBySize, setSolvesBySize] = useState<SolvesByCubeSize>(() => loadSolvesFromStorage())

  const [isSubmittingScore, setIsSubmittingScore] = useState(false)
  const [lastReward, setLastReward] = useState<SubmitScoreReward | null>(null)
  const [celebrationBanner, setCelebrationBanner] = useState<CelebrationEventData | null>(null)

  // Đấu Online 1v1 & Realtime
  const [onlineStage, setOnlineStage] = useState<OnlineArenaStage>('lobby')
  const [onlineMatch, setOnlineMatch] = useState<RubikOnlineMatch | null>(null)
  const [opponentProfile, setOpponentProfile] = useState<PlayerProfile | null>(null)
  const [onlineCountdown, setOnlineCountdown] = useState<number>(0)
  const [onlineElapsedMs, setOnlineElapsedMs] = useState<number>(0)
  const [myOnlineFinished, setMyOnlineFinished] = useState<boolean>(false)
  const [onlineTimeoutRemainingMs, setOnlineTimeoutRemainingMs] = useState<number | null>(null)
  const [isOnlineActionBusy, setIsOnlineActionBusy] = useState<boolean>(false)
  const [onlineError, setOnlineError] = useState<string | null>(null)

  // Refs đồng bộ tức thời cho các callback sự kiện
  const appModeRef = useRef<AppMode>(appMode)
  const freeplayPhaseRef = useRef<FreeplayTimerPhase>(freeplayPhase)
  const startTimeRef = useRef<number>(0)
  const scrambleTextRef = useRef<string>('')
  const isWKeyHeldRef = useRef<boolean>(false)
  const userRef = useRef<User | null>(user)
  const profileRef = useRef<PlayerProfile | null>(profile)
  const setProfileImmediateRef = useRef(setProfileImmediate)
  const refreshProfileRef = useRef(refreshProfile)
  const solvesBySizeRef = useRef<SolvesByCubeSize>(solvesBySize)

  const onlineStageRef = useRef<OnlineArenaStage>(onlineStage)
  const onlineMatchRef = useRef<RubikOnlineMatch | null>(onlineMatch)
  const onlineStartPerfRef = useRef<number>(0)
  const myOnlineFinishedRef = useRef<boolean>(false)
  const startedMatchIdRef = useRef<string>('')
  const finalizedMatchIdRef = useRef<string>('')
  const claimedTimeoutMatchIdRef = useRef<string>('')
  const fallbackFirstFinishMsRef = useRef<number | null>(null)

  const lastSoundMoveKeyRef = useRef<string>('')
  const prevWasSolvedRef = useRef<boolean>(true)
  const solutionRef = useRef<SolveResult | null>(solution)
  const stepCursorRef = useRef<number>(stepCursor)
  const solutionStepStatesRef = useRef<CubeStateNxN[]>([])
  const prevHistoryLenRef = useRef<number>(0)

  useEffect(() => {
    appModeRef.current = appMode
  }, [appMode])

  useEffect(() => {
    freeplayPhaseRef.current = freeplayPhase
  }, [freeplayPhase])

  useEffect(() => {
    scrambleTextRef.current = scrambleText
  }, [scrambleText])

  useEffect(() => {
    solvesBySizeRef.current = solvesBySize
  }, [solvesBySize])

  useEffect(() => {
    userRef.current = user
    profileRef.current = profile
    setProfileImmediateRef.current = setProfileImmediate
    refreshProfileRef.current = refreshProfile
  }, [profile, refreshProfile, setProfileImmediate, user])

  useEffect(() => {
    onlineStageRef.current = onlineStage
    onlineMatchRef.current = onlineMatch
    myOnlineFinishedRef.current = myOnlineFinished
  }, [myOnlineFinished, onlineMatch, onlineStage])

  useEffect(() => {
    solutionRef.current = solution
    stepCursorRef.current = stepCursor
  }, [solution, stepCursor])

  useEffect(() => {
    if (!celebrationBanner) return
    const timer = window.setTimeout(() => {
      setCelebrationBanner(null)
    }, 8000)
    return () => window.clearTimeout(timer)
  }, [celebrationBanner])

  // Xử lý dữ liệu trận đấu 1v1 mới nhận từ Supabase Realtime / RPC
  const processIncomingMatch = useCallback(
    (nextMatch: RubikOnlineMatch) => {
      setOnlineMatch(nextMatch)
      onlineMatchRef.current = nextMatch

      const myId = userRef.current?.id ?? ''
      const oppId =
        nextMatch.player1Id === myId ? nextMatch.player2Id : nextMatch.player1Id

      if (oppId) {
        void fetchProfileByUserId(oppId).then((prof) => {
          if (prof) setOpponentProfile(prof)
        })
      }

      if (nextMatch.status === 'cancelled') {
        onlineStageRef.current = 'lobby'
        setOnlineStage('lobby')
        setOnlineMatch(null)
        setOnlineError('Phòng đấu đã bị hủy.')
        return
      }

      // Khi trận đấu chuyển sang kết thúc (cả 2 đã giải xong hoặc hết giờ 3 phút)
      if (nextMatch.status === 'finished') {
        if (finalizedMatchIdRef.current !== nextMatch.id) {
          finalizedMatchIdRef.current = nextMatch.id
          onlineStageRef.current = 'finished'
          setOnlineStage('finished')
          setOnlineCountdown(0)
          setOnlineTimeoutRemainingMs(null)

          const amP1 = nextMatch.player1Id === myId
          const myRecordedMs = amP1 ? nextMatch.player1TimeMs : nextMatch.player2TimeMs
          if (myRecordedMs !== null) {
            setOnlineElapsedMs(myRecordedMs)
          }

          if (myId && nextMatch.winnerId === myId) {
            fireCelebrationConfetti('grand')
            soundManager.playCelebrationFanfare()
          } else {
            soundManager.playSolvedChime()
          }

          // Tải lại profile để cập nhật rubik_wins & Rank ngay lập tức
          void refreshProfileRef.current()
          if (oppId) {
            void fetchProfileByUserId(oppId).then((prof) => {
              if (prof) setOpponentProfile(prof)
            })
          }
        }
        return
      }

      // Ngay khi người chơi thứ 2 vào phòng -> áp dụng chung chuỗi Scramble và đếm ngược 3 - 2 - 1!
      if (
        nextMatch.player2Id &&
        nextMatch.status === 'playing' &&
        startedMatchIdRef.current !== nextMatch.id
      ) {
        startedMatchIdRef.current = nextMatch.id
        myOnlineFinishedRef.current = false
        setMyOnlineFinished(false)
        fallbackFirstFinishMsRef.current = null
        setOnlineTimeoutRemainingMs(null)
        setOnlineElapsedMs(0)

        const matchedSize = cubeTypeToCubeSize(nextMatch.cubeType)
        setCubeSize(matchedSize)
        engine.setSize(matchedSize)
        engine.setState54(createSolvedStateNxN(matchedSize))
        const parsedMoves = nextMatch.scramble
          .trim()
          .split(/\s+/)
          .filter(Boolean) as MoveNotation[]
        if (parsedMoves.length > 0) {
          engine.applyMovesInstant(parsedMoves, 'scramble')
        }
        engine.clearHistoryOnly()

        onlineStageRef.current = 'countdown'
        setOnlineStage('countdown')
        setOnlineCountdown(3)
        soundManager.playTurnClick({ isFast: true })
      }
    },
    [engine],
  )

  // Đăng ký kênh Supabase Realtime cho phòng đấu đang mở
  const activeRealtimeMatchId =
    onlineMatch && onlineStage !== 'lobby' && onlineStage !== 'finished'
      ? onlineMatch.id
      : null

  useEffect(() => {
    if (!activeRealtimeMatchId) return
    return subscribeToMatchRealtime(activeRealtimeMatchId, processIncomingMatch)
  }, [activeRealtimeMatchId, processIncomingMatch])

  // Nhịp đếm ngược 3 - 2 - 1 trước khi bắt đầu giải 1v1
  useEffect(() => {
    if (onlineStage !== 'countdown') return

    if (onlineCountdown <= 0) return

    const timer = window.setTimeout(() => {
      const nextVal = onlineCountdown - 1
      if (nextVal > 0) {
        setOnlineCountdown(nextVal)
        soundManager.playTurnClick({ isFast: true })
      } else {
        setOnlineCountdown(0)
        onlineStartPerfRef.current = performance.now()
        onlineStageRef.current = 'playing'
        setOnlineStage('playing')
        soundManager.playSolvedChime()
      }
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [onlineCountdown, onlineStage])

  // Đồng hồ bấm giờ trực tiếp trong trận 1v1 (dừng chạy cho riêng bạn khi bạn đã giải xong)
  useEffect(() => {
    if (onlineStage !== 'playing' || myOnlineFinished) return

    let rafId = 0
    const tick = () => {
      setOnlineElapsedMs(Math.max(0, performance.now() - onlineStartPerfRef.current))
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [myOnlineFinished, onlineStage])

  // Theo dõi đồng hồ đếm ngược luật treo giải 3 phút (180s) từ mốc `first_finished_at`
  useEffect(() => {
    if (onlineStage !== 'playing' || !onlineMatch) {
      return
    }

    const oneFinished =
      (onlineMatch.player1TimeMs !== null && onlineMatch.player2TimeMs === null) ||
      (onlineMatch.player2TimeMs !== null && onlineMatch.player1TimeMs === null) ||
      Boolean(onlineMatch.firstFinishedAt)

    if (!oneFinished) {
      fallbackFirstFinishMsRef.current = null
      return
    }

    let baseStartMs: number
    if (onlineMatch.firstFinishedAt) {
      const parsed = new Date(onlineMatch.firstFinishedAt).getTime()
      baseStartMs = Number.isFinite(parsed) ? parsed : Date.now()
    } else {
      if (fallbackFirstFinishMsRef.current === null) {
        fallbackFirstFinishMsRef.current = Date.now()
      }
      baseStartMs = fallbackFirstFinishMsRef.current
    }

    const deadlineMs = baseStartMs + ONLINE_TIMEOUT_DURATION_MS

    const checkRemaining = () => {
      const rem = Math.min(ONLINE_TIMEOUT_DURATION_MS, Math.max(0, deadlineMs - Date.now()))
      setOnlineTimeoutRemainingMs(rem)

      if (rem <= 0 && claimedTimeoutMatchIdRef.current !== onlineMatch.id) {
        claimedTimeoutMatchIdRef.current = onlineMatch.id
        void claimMatchTimeoutRpc(onlineMatch.id).then((updated) => {
          if (updated) {
            processIncomingMatch(updated)
          }
        })
      }
    }

    const initTimer = window.setTimeout(checkRemaining, 0)
    const intervalId = window.setInterval(checkRemaining, 250)

    return () => {
      window.clearTimeout(initTimer)
      window.clearInterval(intervalId)
    }
  }, [onlineMatch, onlineStage, processIncomingMatch])

  // Lắng nghe Engine 3D cho SFX, Freeplay và Đấu Online 1v1
  useEffect(() => {
    const unsubscribe = engine.subscribe((nextSnap) => {
      setSnapshot(nextSnap)

      if (nextSnap.activeMove !== null) {
        const moveKey = `${nextSnap.history.length}:${nextSnap.activeMove}`
        if (moveKey !== lastSoundMoveKeyRef.current) {
          lastSoundMoveKeyRef.current = moveKey
          soundManager.playTurnClick({
            isDouble: nextSnap.activeMove.endsWith('2'),
            isFast: nextSnap.activeMoveSource === 'scramble' || nextSnap.queueLength >= 4,
          })
        }
      } else {
        lastSoundMoveKeyRef.current = ''
      }

      const busy = nextSnap.activeMove !== null || nextSnap.queueLength > 0

      // 1. Chế độ Học tập: tự động nhận diện bước vuốt/xoay của người chơi khớp với công thức hướng dẫn
      if (appModeRef.current === 'learn' && !busy) {
        const activeSol = solutionRef.current
        const states = solutionStepStatesRef.current
        const curCursor = stepCursorRef.current

        if (
          activeSol &&
          !activeSol.alreadySolved &&
          states.length === activeSol.steps.length + 1 &&
          nextSnap.lastCompletedSource === 'player' &&
          nextSnap.history.length !== prevHistoryLenRef.current
        ) {
          prevHistoryLenRef.current = nextSnap.history.length
          const expectedStep = activeSol.steps[curCursor]

          if (
            curCursor < activeSol.steps.length &&
            areCubeStatesEqual(nextSnap.state54, states[curCursor + 1])
          ) {
            const nextCur = curCursor + 1
            stepCursorRef.current = nextCur
            setStepCursor(nextCur)
            setPracticeHint(null)
          } else if (
            curCursor > 0 &&
            areCubeStatesEqual(nextSnap.state54, states[curCursor - 1])
          ) {
            const prevCur = curCursor - 1
            stepCursorRef.current = prevCur
            setStepCursor(prevCur)
            setPracticeHint(null)
          } else if (
            curCursor <= activeSol.steps.length &&
            areCubeStatesEqual(nextSnap.state54, states[curCursor])
          ) {
            setPracticeHint(null)
          } else if (expectedStep) {
            const lastMove = nextSnap.history[nextSnap.history.length - 1]
            // Kiểm tra nếu người chơi vừa vuốt được nửa bước 180° (ví dụ U của U2) hoặc 1 lớp của bước 2 lớp rộng 4x4 (ví dụ R của Rw)
            const isHalfOfDouble =
              expectedStep.token.endsWith('2') &&
              lastMove &&
              expectedStep.token.startsWith(lastMove.replace("'", ''))
            const isPartOfWide =
              expectedStep.token.includes('w') &&
              lastMove &&
              (lastMove.startsWith(expectedStep.token[0]) ||
                lastMove.startsWith(`2${expectedStep.token[0]}`))

            if (isHalfOfDouble) {
              setPracticeHint(
                `Đã xoay 90° (1/2 của ${expectedStep.token}) — vuốt tiếp 90° cùng chiều để hoàn tất bước!`,
              )
            } else if (isPartOfWide) {
              setPracticeHint(
                `Bước ${expectedStep.token} gồm 2 lớp — hãy xoay thêm lớp đi kèm để hoàn tất bước!`,
              )
            } else if (lastMove) {
              const undoNotation = getInverseMove(lastMove)
              setPracticeHint(
                `Bạn vừa xoay ${lastMove} (công thức cần ${expectedStep.token}). Xoay ${undoNotation} để quay lại hoặc bấm nút Đầu.`,
              )
            }
          }
        } else {
          prevHistoryLenRef.current = nextSnap.history.length
        }

        if (
          nextSnap.isSolved &&
          !prevWasSolvedRef.current &&
          nextSnap.history.length > 0
        ) {
          soundManager.playSolvedChime()
        }
      }
      prevWasSolvedRef.current = nextSnap.isSolved

      // 2. Chế độ Đấu Online 1v1: khi người chơi giải hoàn chỉnh khối Rubik!
      if (
        appModeRef.current === 'online' &&
        onlineStageRef.current === 'playing' &&
        !myOnlineFinishedRef.current &&
        nextSnap.isSolved &&
        nextSnap.playerMoveCount > 0
      ) {
        const finalOnlineMs = Math.max(
          10,
          Math.round(performance.now() - onlineStartPerfRef.current),
        )
        const moveCnt = nextSnap.playerMoveCount
        myOnlineFinishedRef.current = true
        setMyOnlineFinished(true)
        setOnlineElapsedMs(finalOnlineMs)
        soundManager.playSolvedChime()

        const currentMatch = onlineMatchRef.current
        if (currentMatch) {
          void submitMatchSolveRpc({
            matchId: currentMatch.id,
            timeMs: finalOnlineMs,
            moveCount: moveCnt,
          }).then((updated) => {
            if (updated) {
              processIncomingMatch(updated)
            }
          })
        }
        return
      }

      // 3. Chế độ Freeplay tính giờ cá nhân
      if (appModeRef.current !== 'freeplay') return

      const currentPhase = freeplayPhaseRef.current

      if (currentPhase === 'scrambling' && !busy && !nextSnap.isSolved) {
        freeplayPhaseRef.current = 'ready'
        setFreeplayPhase('ready')
        setElapsedMs(0)
      }

      if (currentPhase === 'running' && nextSnap.isSolved && nextSnap.playerMoveCount > 0) {
        const finalMs = Math.max(10, Math.round(performance.now() - startTimeRef.current))
        freeplayPhaseRef.current = 'finished'
        setFreeplayPhase('finished')
        setElapsedMs(finalMs)

        const sz = nextSnap.size
        const moveCnt = nextSnap.playerMoveCount
        const usedScramble = scrambleTextRef.current

        const prevList = solvesBySizeRef.current[sz]
        const prevStats = computeFreeplayStats(prevList)
        const achievedLocalPb = prevStats.pbMs === null || finalMs < prevStats.pbMs
        setIsNewPb(achievedLocalPb)

        const newRecord: FreeplaySolveRecord = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          cubeSize: sz,
          timeMs: finalMs,
          moveCount: moveCnt,
          scramble: usedScramble,
          createdAt: new Date().toISOString(),
        }

        const updatedSolves: SolvesByCubeSize = {
          ...solvesBySizeRef.current,
          [sz]: [newRecord, ...prevList],
        }
        solvesBySizeRef.current = updatedSolves
        setSolvesBySize(updatedSolves)
        saveSolvesToStorage(updatedSolves)

        const activeUser = userRef.current
        if (!activeUser) {
          if (achievedLocalPb) {
            fireCelebrationConfetti('standard')
            soundManager.playCelebrationFanfare()
            setCelebrationBanner({
              cubeSize: sz,
              timeMs: finalMs,
              moveCount: moveCnt,
              isNewSr: false,
              isNewPb: true,
              leveledUp: false,
            })
          } else {
            soundManager.playSolvedChime()
          }
          return
        }

        let alreadyCelebrated = false
        if (achievedLocalPb) {
          alreadyCelebrated = true
          fireCelebrationConfetti('standard')
          soundManager.playCelebrationFanfare()
        }

        setIsSubmittingScore(true)
        setLastReward(null)
        void submitRubikFreeplayScore({
          user: activeUser,
          prevProfile: profileRef.current,
          cubeSize: sz,
          timeMs: finalMs,
          moveCount: moveCnt,
          scramble: usedScramble,
        })
          .then((res) => {
            if (!res) {
              if (!alreadyCelebrated) soundManager.playSolvedChime()
              return
            }

            const { reward, updatedProfile } = res
            setLastReward(reward)
            setProfileImmediateRef.current(updatedProfile)

            const isMajorMilestone =
              reward.isNewSr || reward.isNewPb || reward.leveledUp || achievedLocalPb

            if (reward.isNewPb || achievedLocalPb) {
              setIsNewPb(true)
            }

            if (reward.isNewSr) {
              fireCelebrationConfetti('grand')
              soundManager.playCelebrationFanfare()
            } else if (isMajorMilestone && !alreadyCelebrated) {
              fireCelebrationConfetti('standard')
              soundManager.playCelebrationFanfare()
            } else if (!alreadyCelebrated) {
              soundManager.playSolvedChime()
            }

            if (isMajorMilestone) {
              setCelebrationBanner({
                cubeSize: sz,
                timeMs: finalMs,
                moveCount: moveCnt,
                isNewSr: reward.isNewSr,
                isNewPb: reward.isNewPb || achievedLocalPb,
                leveledUp: reward.leveledUp,
                newLevel: reward.newLevel,
                xpEarned: reward.xpEarned,
              })
            }
          })
          .finally(() => {
            setIsSubmittingScore(false)
          })
      }
    })

    return () => {
      unsubscribe()
    }
  }, [engine, processIncomingMatch])

  useEffect(() => {
    return () => {
      // Hủy phòng đang chờ nếu người chơi rời trang khi chưa ghép được đối thủ
      const m = onlineMatchRef.current
      const u = userRef.current
      if (m && u && onlineStageRef.current === 'waiting' && m.player1Id === u.id) {
        void cancelWaitingMatch(m.id, u.id)
      }
      engine.dispose()
    }
  }, [engine])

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

  const handleToggleSound = useCallback(() => {
    const next = soundManager.toggle()
    setIsSoundEnabled(next)
  }, [])

  const clearActiveSolution = useCallback(() => {
    setIsPlaying(false)
    setSolution(null)
    setSolveStartState(null)
    setStepCursor(0)
    setPracticeHint(null)
    setSolveError(null)
    solutionStepStatesRef.current = []
  }, [])

  const resetFreeplayTimer = useCallback(() => {
    freeplayPhaseRef.current = 'idle'
    setFreeplayPhase('idle')
    setElapsedMs(0)
    setScrambleText('')
    setIsNewPb(false)
    setLastReward(null)
    setCelebrationBanner(null)
    setIsSubmittingScore(false)
  }, [])

  const resetOnlineArenaToLobby = useCallback(() => {
    const curMatch = onlineMatchRef.current
    const curUser = userRef.current
    if (
      curMatch &&
      curUser &&
      onlineStageRef.current === 'waiting' &&
      curMatch.player1Id === curUser.id
    ) {
      void cancelWaitingMatch(curMatch.id, curUser.id)
    }

    onlineStageRef.current = 'lobby'
    onlineMatchRef.current = null
    myOnlineFinishedRef.current = false
    setOnlineStage('lobby')
    setOnlineMatch(null)
    setOpponentProfile(null)
    setOnlineCountdown(0)
    setOnlineElapsedMs(0)
    setMyOnlineFinished(false)
    setOnlineTimeoutRemainingMs(null)
    setOnlineError(null)
  }, [])

  const isOnlineMatchLocked =
    appMode === 'online' &&
    (onlineStage === 'waiting' || onlineStage === 'countdown' || onlineStage === 'playing')

  const handleSelectCubeSize = useCallback(
    (newSize: CubeSize) => {
      if (newSize === cubeSize || isOnlineMatchLocked) return
      setIsPaintMode(false)
      setCenterWarning(null)
      clearActiveSolution()
      resetFreeplayTimer()
      if (appMode === 'online') {
        resetOnlineArenaToLobby()
      }
      setCubeSize(newSize)
      engine.setSize(newSize)
    },
    [
      appMode,
      clearActiveSolution,
      cubeSize,
      engine,
      isOnlineMatchLocked,
      resetFreeplayTimer,
      resetOnlineArenaToLobby,
    ],
  )

  const handleSelectAppMode = useCallback(
    (mode: AppMode) => {
      if (mode === appMode) return
      setIsPaintMode(false)
      setCenterWarning(null)
      clearActiveSolution()
      resetFreeplayTimer()
      resetOnlineArenaToLobby()
      setAppMode(mode)
      engine.reset()
    },
    [appMode, clearActiveSolution, engine, resetFreeplayTimer, resetOnlineArenaToLobby],
  )

  // Các hành động sảnh Đấu Online 1v1
  const handleQuickMatch = useCallback(async () => {
    if (!user) return
    setOnlineError(null)
    setIsOnlineActionBusy(true)
    resetOnlineArenaToLobby()
    try {
      const m = await findOrCreateQuickMatch(user.id, cubeSize)
      if (m.status === 'waiting') {
        setOnlineMatch(m)
        onlineMatchRef.current = m
        onlineStageRef.current = 'waiting'
        setOnlineStage('waiting')
      } else {
        processIncomingMatch(m)
      }
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Không thể tìm trận lúc này.')
    } finally {
      setIsOnlineActionBusy(false)
    }
  }, [cubeSize, processIncomingMatch, resetOnlineArenaToLobby, user])

  const handleCreatePrivateRoom = useCallback(async () => {
    if (!user) return
    setOnlineError(null)
    setIsOnlineActionBusy(true)
    resetOnlineArenaToLobby()
    try {
      const m = await createPrivateMatch(user.id, cubeSize)
      setOnlineMatch(m)
      onlineMatchRef.current = m
      onlineStageRef.current = 'waiting'
      setOnlineStage('waiting')
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Không thể tạo phòng riêng.')
    } finally {
      setIsOnlineActionBusy(false)
    }
  }, [cubeSize, resetOnlineArenaToLobby, user])

  const handleJoinPrivateRoom = useCallback(
    async (code: string) => {
      if (!user) return
      setOnlineError(null)
      setIsOnlineActionBusy(true)
      try {
        const m = await joinMatchByRoomCode(user.id, code)
        if (m.status === 'waiting') {
          setOnlineMatch(m)
          onlineMatchRef.current = m
          onlineStageRef.current = 'waiting'
          setOnlineStage('waiting')
        } else {
          processIncomingMatch(m)
        }
      } catch (err) {
        setOnlineError(err instanceof Error ? err.message : 'Không thể vào phòng.')
      } finally {
        setIsOnlineActionBusy(false)
      }
    },
    [processIncomingMatch, user],
  )

  const handleCancelWaiting = useCallback(() => {
    resetOnlineArenaToLobby()
    engine.reset()
  }, [engine, resetOnlineArenaToLobby])

  const handleBackToOnlineLobby = useCallback(() => {
    resetOnlineArenaToLobby()
    engine.reset()
  }, [engine, resetOnlineArenaToLobby])

  // Tự động đưa Chủ phòng hoặc Bạn được mời vào thẳng phòng đấu Rubik 1v1 từ lời mời Realtime
  const [searchParams, setSearchParams] = useSearchParams()
  const handledInviteParamRef = useRef<string | null>(null)

  useEffect(() => {
    if (!user) return
    const hostMatchId = searchParams.get('hostMatchId')?.trim() ?? ''
    const joinRoomCode = searchParams.get('joinRoom')?.trim() ?? ''
    if (!hostMatchId && !joinRoomCode) return

    const paramSig = hostMatchId ? `host:${hostMatchId}` : `join:${joinRoomCode}`
    if (handledInviteParamRef.current === paramSig) return
    handledInviteParamRef.current = paramSig

    const timer = window.setTimeout(() => {
      setSearchParams({}, { replace: true })
      setIsPaintMode(false)
      setCenterWarning(null)
      clearActiveSolution()
      resetFreeplayTimer()
      resetOnlineArenaToLobby()
      setAppMode('online')
      setOnlineError(null)
      setIsOnlineActionBusy(true)

      if (hostMatchId) {
        void fetchMatchById(hostMatchId)
          .then((m) => {
            if (!m) {
              setOnlineError('Không tìm thấy phòng chờ vừa tạo.')
              return
            }
            const mSize = cubeTypeToCubeSize(m.cubeType)
            setCubeSize(mSize)
            engine.setSize(mSize)
            if (m.status === 'waiting') {
              setOnlineMatch(m)
              onlineMatchRef.current = m
              onlineStageRef.current = 'waiting'
              setOnlineStage('waiting')
            } else {
              processIncomingMatch(m)
            }
          })
          .catch((err: unknown) => {
            setOnlineError(err instanceof Error ? err.message : 'Không thể mở phòng chờ.')
          })
          .finally(() => {
            setIsOnlineActionBusy(false)
          })
      } else if (joinRoomCode) {
        void joinMatchByRoomCode(user.id, joinRoomCode)
          .then((m) => {
            const mSize = cubeTypeToCubeSize(m.cubeType)
            setCubeSize(mSize)
            engine.setSize(mSize)
            if (m.status === 'waiting') {
              setOnlineMatch(m)
              onlineMatchRef.current = m
              onlineStageRef.current = 'waiting'
              setOnlineStage('waiting')
            } else {
              processIncomingMatch(m)
            }
          })
          .catch((err: unknown) => {
            setOnlineError(
              err instanceof Error ? err.message : 'Không thể tham gia phòng được mời.',
            )
          })
          .finally(() => {
            setIsOnlineActionBusy(false)
          })
      }
    }, 0)

    return () => window.clearTimeout(timer)
  }, [
    clearActiveSolution,
    engine,
    processIncomingMatch,
    resetFreeplayTimer,
    resetOnlineArenaToLobby,
    searchParams,
    setSearchParams,
    user,
  ])

  // Bắt đầu ngay đồng hồ Freeplay chuẩn WCA ngay tại khoảnh khắc cú vuốt đầu tiên trên khối 3D khởi phát
  const handleSwipeTurnWillStart = useCallback(() => {
    if (appModeRef.current === 'freeplay' && freeplayPhaseRef.current === 'ready') {
      startTimeRef.current = performance.now()
      freeplayPhaseRef.current = 'running'
      setFreeplayPhase('running')
      setElapsedMs(0)
      setIsNewPb(false)
      setLastReward(null)
      setCelebrationBanner(null)
      engine.clearHistoryOnly()
    }
  }, [engine])

  const triggerPlayerMove = useCallback(
    (notation: MoveNotation) => {
      if (isPaintMode || isPlaying) return
      if (appModeRef.current === 'freeplay' && freeplayPhaseRef.current === 'scrambling') {
        return
      }
      if (appModeRef.current === 'online') {
        // Chỉ cho phép xoay khi đang thi đấu (không cho xoay lúc đếm ngược 3-2-1 hoặc khi bạn đã giải xong)
        if (onlineStageRef.current === 'countdown' || onlineStageRef.current === 'waiting') {
          return
        }
        if (onlineStageRef.current === 'playing' && myOnlineFinishedRef.current) {
          return
        }
      }

      if (appModeRef.current === 'freeplay' && freeplayPhaseRef.current === 'ready') {
        startTimeRef.current = performance.now()
        freeplayPhaseRef.current = 'running'
        setFreeplayPhase('running')
        setElapsedMs(0)
        setIsNewPb(false)
        setLastReward(null)
        setCelebrationBanner(null)
        engine.clearHistoryOnly()
      }

      engine.enqueueMove(notation, undefined, 'player')
    },
    [engine, isPaintMode, isPlaying],
  )

  const handleScramble = useCallback(() => {
    if (isOnlineMatchLocked) return
    setIsPaintMode(false)
    setCenterWarning(null)
    setCelebrationBanner(null)
    clearActiveSolution()

    if (appModeRef.current === 'freeplay') {
      engine.reset()
      const moves = engine.scramble()
      const scrStr = moves.join(' ')
      scrambleTextRef.current = scrStr
      setScrambleText(scrStr)
      setIsNewPb(false)
      setLastReward(null)
      setElapsedMs(0)
      freeplayPhaseRef.current = 'scrambling'
      setFreeplayPhase('scrambling')
    } else {
      engine.scramble()
    }
  }, [clearActiveSolution, engine, isOnlineMatchLocked])

  const handleReset = useCallback(() => {
    if (isOnlineMatchLocked) return
    setIsPaintMode(false)
    setCenterWarning(null)
    clearActiveSolution()
    resetFreeplayTimer()
    engine.reset()
  }, [clearActiveSolution, engine, isOnlineMatchLocked, resetFreeplayTimer])

  const handleTogglePaintMode = useCallback(() => {
    setCenterWarning(null)
    setSolveError(null)
    if (!isPaintMode) {
      clearActiveSolution()
      resetFreeplayTimer()
      resetOnlineArenaToLobby()
      setAppMode('learn')
      engine.setState54(engine.getSnapshot().state54)
      setIsPaintMode(true)
    } else {
      setIsPaintMode(false)
    }
  }, [
    clearActiveSolution,
    engine,
    isPaintMode,
    resetFreeplayTimer,
    resetOnlineArenaToLobby,
  ])

  const handlePaintSticker = useCallback(
    (face: FaceName, index: number) => {
      if (!isPaintMode) return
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
      soundManager.playTurnClick({ isFast: true })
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
        // Tiền tính toán chuỗi trạng thái chuẩn của từng bước để nhận diện tự động khi người chơi tự vuốt theo công thức
        const simEngine = new RubiksCubeEngine(cubeSize)
        simEngine.setState54(currentState)
        const expectedStates: CubeStateNxN[] = [cloneStateNxN(currentState)]
        for (const st of result.steps) {
          simEngine.applyMovesInstant(st.atomicMoves, 'system')
          expectedStates.push(cloneStateNxN(simEngine.getSnapshot().state54))
        }
        simEngine.dispose()
        solutionStepStatesRef.current = expectedStates
        prevHistoryLenRef.current = engine.getSnapshot().history.length

        setSolveStartState(currentState)
        setSolution(result)
        setStepCursor(0)
        setPracticeHint(null)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể giải trạng thái Rubik này.'
        setSolveError(msg)
      } finally {
        setIsSolvingCompute(false)
      }
    }, 20)
  }, [cubeSize, engine, solverMode])

  const stepDurationMs = useMemo(
    () => Math.max(65, Math.round(220 / speedMultiplier)),
    [speedMultiplier],
  )

  const handleNextStep = useCallback(() => {
    if (!solution || isEngineBusy || stepCursor >= solution.steps.length) return
    const expectedStates = solutionStepStatesRef.current
    if (expectedStates[stepCursor] && !areCubeStatesEqual(engine.getSnapshot().state54, expectedStates[stepCursor])) {
      engine.setState54(expectedStates[stepCursor])
    }
    const step = solution.steps[stepCursor]
    engine.enqueueMoves(step.atomicMoves, stepDurationMs, 'solver')
    setPracticeHint(null)
    setStepCursor((c) => c + 1)
  }, [engine, isEngineBusy, solution, stepCursor, stepDurationMs])

  const handlePrevStep = useCallback(() => {
    if (!solution || isEngineBusy || stepCursor <= 0) return
    const expectedStates = solutionStepStatesRef.current
    if (expectedStates[stepCursor] && !areCubeStatesEqual(engine.getSnapshot().state54, expectedStates[stepCursor])) {
      engine.setState54(expectedStates[stepCursor])
    }
    const prevStep = solution.steps[stepCursor - 1]
    engine.enqueueMoves(prevStep.inverseAtomicMoves, stepDurationMs, 'solver')
    setPracticeHint(null)
    setStepCursor((c) => c - 1)
  }, [engine, isEngineBusy, solution, stepCursor, stepDurationMs])

  const handleTogglePlay = useCallback(() => {
    if (!solution || solution.alreadySolved) return
    if (stepCursor >= solution.steps.length) return
    const expectedStates = solutionStepStatesRef.current
    if (
      !isPlaying &&
      expectedStates[stepCursor] &&
      !areCubeStatesEqual(engine.getSnapshot().state54, expectedStates[stepCursor])
    ) {
      engine.setState54(expectedStates[stepCursor])
    }
    setPracticeHint(null)
    setIsPlaying((prev) => !prev)
  }, [engine, isPlaying, solution, stepCursor])

  const handleRestartSolution = useCallback(() => {
    if (!solveStartState) return
    setIsPlaying(false)
    setPracticeHint(null)
    engine.setState54(solveStartState)
    prevHistoryLenRef.current = engine.getSnapshot().history.length
    setStepCursor(0)
  }, [engine, solveStartState])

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

  const handleDeleteSolve = useCallback(
    (id: string) => {
      setSolvesBySize((prev) => {
        const updated: SolvesByCubeSize = {
          ...prev,
          [cubeSize]: prev[cubeSize].filter((item) => item.id !== id),
        }
        solvesBySizeRef.current = updated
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
      solvesBySizeRef.current = updated
      saveSolvesToStorage(updated)
      return updated
    })
    setIsNewPb(false)
  }, [cubeSize])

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
          practiceHint,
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

  const myUserId = user?.id ?? ''
  const opponentTimeMs =
    onlineMatch && myUserId
      ? onlineMatch.player1Id === myUserId
        ? onlineMatch.player2TimeMs
        : onlineMatch.player1TimeMs
      : null
  const opponentMoves =
    onlineMatch && myUserId
      ? onlineMatch.player1Id === myUserId
        ? onlineMatch.player2Moves
        : onlineMatch.player1Moves
      : null

  const isMoveControlsDisabled =
    isPaintMode ||
    isPlaying ||
    (appMode === 'freeplay' && freeplayPhase === 'scrambling') ||
    (appMode === 'online' &&
      (onlineStage === 'waiting' ||
        onlineStage === 'countdown' ||
        (onlineStage === 'playing' && myOnlineFinished)))

  return (
    <div className="flex w-full flex-1 flex-col overflow-x-hidden bg-[#FAF7F2] text-stone-800 lg:min-h-[640px] lg:h-[calc(100dvh-154px)] lg:overflow-hidden">
      {/* Thanh công cụ phụ của game Rubik 3D Master */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E6DFD3] bg-[#F5EFE6]/85 px-3 py-2 backdrop-blur-sm sm:px-5">
        <div className="flex items-center gap-2">
          <Box className="h-4 w-4 shrink-0 text-amber-600" />
          <span className="text-xs font-extrabold text-stone-800 sm:text-sm">Rubik 3D Master</span>
          <span className="hidden text-xs text-stone-500 md:inline">
            • Học từng bước, Đua tốc độ &amp; Đấu Online 1v1
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FFFDF9] p-1 shadow-2xs">
            {CUBE_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                disabled={isOnlineMatchLocked}
                onClick={() => handleSelectCubeSize(sz)}
                className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-extrabold transition disabled:opacity-45 sm:px-3 ${
                  cubeSize === sz
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-stone-600 hover:bg-[#F5EFE6] hover:text-stone-800'
                }`}
              >
                {sz}×{sz}
              </button>
            ))}
          </div>

          {/* Bộ chuyển 3 chế độ: Học tập | Freeplay | Đấu Online (1v1) */}
          <div className="flex items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FFFDF9] p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => handleSelectAppMode('learn')}
              className={`flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold transition sm:gap-1.5 sm:px-3 ${
                appMode === 'learn'
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'text-stone-600 hover:bg-[#F5EFE6] hover:text-stone-800'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5 shrink-0" />
              <span>Học tập</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectAppMode('freeplay')}
              className={`flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold transition sm:gap-1.5 sm:px-3 ${
                appMode === 'freeplay'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-stone-600 hover:bg-[#F5EFE6] hover:text-stone-800'
              }`}
            >
              <Timer className="h-3.5 w-3.5 shrink-0" />
              <span>Freeplay</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectAppMode('online')}
              className={`flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-extrabold transition sm:gap-1.5 sm:px-3 ${
                appMode === 'online'
                  ? 'bg-gradient-to-r from-amber-600 to-teal-600 text-white shadow-2xs'
                  : 'text-stone-600 hover:bg-[#F5EFE6] hover:text-stone-800'
              }`}
            >
              <Swords className="h-3.5 w-3.5 shrink-0" />
              <span>Đấu Online (1v1)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bố cục chính của game Rubik */}
      <div className="mx-auto flex w-full max-w-[1500px] min-w-0 flex-1 flex-col gap-3 p-3 sm:gap-3.5 sm:p-4 lg:min-h-0 lg:flex-row">
        <section className="flex min-w-0 flex-1 flex-col gap-3 lg:min-h-0">
          {celebrationBanner && (
            <CelebrationBanner
              data={celebrationBanner}
              onDismiss={() => setCelebrationBanner(null)}
            />
          )}

          {/* Thanh trạng thái Đối thủ trực tuyến ở phía trên khi thi đấu 1v1 */}
          {appMode === 'online' && (
            <OpponentStatusBar
              opponentProfile={opponentProfile}
              opponentTimeMs={opponentTimeMs}
              opponentMoves={opponentMoves}
              timeoutRemainingMs={onlineTimeoutRemainingMs}
              stage={onlineStage}
            />
          )}

          <ActionToolbar
            cubeSize={cubeSize}
            appMode={appMode}
            isOnlineMatchLocked={isOnlineMatchLocked}
            onScramble={handleScramble}
            onReset={handleReset}
            isPaintMode={isPaintMode}
            onTogglePaintMode={handleTogglePaintMode}
            isSoundEnabled={isSoundEnabled}
            onToggleSound={handleToggleSound}
            isSolved={snapshot.isSolved}
            queueLength={snapshot.queueLength}
            activeMove={snapshot.activeMove}
            moveCount={snapshot.history.length}
          />

          <div className="h-[320px] w-full sm:h-[400px] lg:h-auto lg:min-h-[340px] lg:flex-1">
            <CubeCanvas
              engine={engine}
              cubeSize={cubeSize}
              canSwipeCube={!isMoveControlsDisabled}
              onSwipeTurnWillStart={handleSwipeTurnWillStart}
              isPaintMode={isPaintMode}
              onPaintSticker={handlePaintSticker}
              guidedOverlay={guidedOverlay}
              freeplayOverlay={freeplayOverlay}
              onlineCountdown={onlineStage === 'countdown' ? onlineCountdown : null}
            />
          </div>

          <MoveHistoryBar history={snapshot.history} activeMove={snapshot.activeMove} />
        </section>

        <aside className="flex w-full min-w-0 shrink-0 flex-col gap-3 overflow-x-hidden pb-4 lg:w-[415px] lg:overflow-y-auto lg:pr-1 lg:pb-0 xl:w-[445px]">
          {appMode === 'online' ? (
            <>
              <OnlineArenaPanel
                isLoggedIn={Boolean(user)}
                isConfigured={isConfigured}
                onSignInGoogle={() => void signInWithGoogle()}
                myProfile={profile}
                opponentProfile={opponentProfile}
                cubeSize={cubeSize}
                onSelectCubeSize={handleSelectCubeSize}
                stage={onlineStage}
                match={onlineMatch}
                countdownSec={onlineCountdown}
                elapsedMs={onlineElapsedMs}
                myMoveCount={snapshot.playerMoveCount}
                mySolvedWaitingOpponent={myOnlineFinished}
                timeoutRemainingMs={onlineTimeoutRemainingMs}
                isBusyAction={isOnlineActionBusy}
                errorMsg={onlineError}
                onQuickMatch={() => void handleQuickMatch()}
                onCreatePrivateRoom={() => void handleCreatePrivateRoom()}
                onJoinPrivateRoom={(c) => void handleJoinPrivateRoom(c)}
                onCancelWaiting={handleCancelWaiting}
                onBackToLobby={handleBackToOnlineLobby}
              />

              {onlineMatch && user && onlineStage !== 'lobby' && (
                <MatchChat
                  key={onlineMatch.id}
                  matchId={onlineMatch.id}
                  gameType="rubik"
                  myUserId={user.id}
                  opponentName={opponentProfile?.displayName ?? 'Đối thủ'}
                />
              )}

              <MoveControls
                cubeSize={cubeSize}
                onMove={triggerPlayerMove}
                activeMove={snapshot.activeMove}
                disabled={isMoveControlsDisabled}
              />

              <CubeNetPreview state54={snapshot.state54} />
            </>
          ) : appMode === 'freeplay' ? (
            <>
              <FreeplayTimerPanel
                cubeSize={cubeSize}
                phase={freeplayPhase}
                elapsedMs={elapsedMs}
                playerMoves={snapshot.playerMoveCount}
                scrambleText={scrambleText}
                isNewPb={isNewPb}
                solves={solvesBySize[cubeSize]}
                isLoggedIn={Boolean(user)}
                isSubmittingScore={isSubmittingScore}
                lastReward={lastReward}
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
      </div>
    </div>
  )
}
