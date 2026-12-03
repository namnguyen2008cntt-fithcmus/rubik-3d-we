import type { User } from '@supabase/supabase-js'
import { Bot, Grid3X3, Sparkles, Swords, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MatchChat } from '../../components/MatchChat'
import { useAuth } from '../../contexts/useAuth'
import {
  RPS_LABELS,
  chooseCaroAiMove,
  cloneCaroBoard,
  countCaroStones,
  createEmptyCaroBoard,
  diffLastPlacedCell,
  findCaroWinningLine,
  isCaroBoardFull,
  resolveRpsWinner,
} from '../../lib/caro'
import type {
  CaroAiDifficulty,
  CaroBoard,
  CaroCoord,
  CaroMark,
  RpsChoice,
} from '../../lib/caro'
import {
  cancelWaitingCaroMatch,
  claimCaroTimeoutRpc,
  createPrivateCaroMatch,
  fetchCaroMatchById,
  fetchCaroProfileByUserId,
  findOrCreateCaroQuickMatch,
  joinCaroMatchByRoomCode,
  makeCaroMoveRpc,
  submitCaroRpsRpc,
  subscribeToCaroMatchRealtime,
} from '../../lib/caroMatchmaking'
import type { CaroOnlineMatch } from '../../lib/caroMatchmaking'
import { fireCelebrationConfetti } from '../../lib/confetti'
import { soundManager } from '../../lib/sound'
import { submitCaroAiMatchScore } from '../../lib/supabase'
import type { PlayerProfile } from '../../lib/supabase'
import { CaroPaperBoard } from './components/CaroPaperBoard'
import type { ActivePenAnimation } from './components/CaroPaperBoard'
import { CaroRpsOverlay } from './components/CaroRpsOverlay'
import type { RpsVisualPhase } from './components/CaroRpsOverlay'
import { CaroScoreHeader } from './components/CaroScoreHeader'
import { CaroSidePanel } from './components/CaroSidePanel'
import type {
  CaroGameMode,
  CaroOnlineStage,
  CaroPveStage,
} from './components/CaroSidePanel'

const ONLINE_TURN_TIMEOUT_MS = 60_000 // 60 giây mỗi lượt
const RPS_CHOICES: RpsChoice[] = ['scissors', 'rock', 'paper']

function inferOpponentRpsFromOutcome(
  myChoice: RpsChoice,
  outcome: 'win' | 'lose',
): RpsChoice {
  if (myChoice === 'rock') return outcome === 'win' ? 'scissors' : 'paper'
  if (myChoice === 'paper') return outcome === 'win' ? 'rock' : 'scissors'
  return outcome === 'win' ? 'paper' : 'rock'
}

export function CaroGamePage() {
  const { user, profile, isConfigured, signInWithGoogle, refreshProfile, setProfileImmediate } =
    useAuth()

  const [gameMode, setGameMode] = useState<CaroGameMode>('pve')
  const [isSoundEnabled, setIsSoundEnabled] = useState<boolean>(() => soundManager.isEnabled())

  // Hiệu ứng Cánh tay cầm bút vẽ X / O dùng chung cho cả PvE & Online
  const [activePenAnim, setActivePenAnim] = useState<ActivePenAnimation | null>(null)
  const penAnimCounterRef = useRef<number>(0)
  const penClearTimerRef = useRef<number | null>(null)

  // Hiệu ứng Sân khấu 2 Bàn tay Oẳn tù tì nhún nhịp 1 - 2 - 3 trước khi mở tay
  const [rpsVisualPhase, setRpsVisualPhase] = useState<RpsVisualPhase>('choosing')
  const [rpsPumpBeat, setRpsPumpBeat] = useState<0 | 1 | 2 | 3>(0)
  const [rpsSelectedChoice, setRpsSelectedChoice] = useState<RpsChoice | null>(null)
  const [rpsRevealedMine, setRpsRevealedMine] = useState<RpsChoice | null>(null)
  const [rpsRevealedOpp, setRpsRevealedOpp] = useState<RpsChoice | null>(null)
  const [rpsRevealOutcome, setRpsRevealOutcome] = useState<'win' | 'lose' | 'draw' | null>(null)
  const [rpsStatusMessage, setRpsStatusMessage] = useState<string | null>(null)
  const rpsTimersRef = useRef<number[]>([])

  // ==================== STATE CHẾ ĐỘ 1: ĐÁNH VỚI MÁY (PvE) ====================
  const [difficulty, setDifficulty] = useState<CaroAiDifficulty>('easy')
  const [pveStage, setPveStage] = useState<CaroPveStage>('rps')
  const [pveBoard, setPveBoard] = useState<CaroBoard>(() => createEmptyCaroBoard())
  const [pveLastMove, setPveLastMove] = useState<CaroCoord | null>(null)
  const [pveMyMark, setPveMyMark] = useState<CaroMark>('X')
  const [pveTurnMark, setPveTurnMark] = useState<CaroMark>('X')
  const [pveMyScore, setPveMyScore] = useState<number>(0)
  const [pveAiScore, setPveAiScore] = useState<number>(0)
  const [pveRoundNumber, setPveRoundNumber] = useState<number>(1)
  const [pveLastRoundLoser, setPveLastRoundLoser] = useState<'human' | 'ai'>('human')

  const [pveTotalPlayerMoves, setPveTotalPlayerMoves] = useState<number>(0)
  const [pveLastXpEarned, setPveLastXpEarned] = useState<number | null>(null)
  const [pveLeveledUp, setPveLeveledUp] = useState<boolean>(false)
  const [isSubmittingPveXp, setIsSubmittingPveXp] = useState<boolean>(false)
  const [roundToast, setRoundToast] = useState<string | null>(null)

  // ==================== STATE CHẾ ĐỘ 2: ĐẤU ONLINE 1v1 ====================
  const [onlineStage, setOnlineStage] = useState<CaroOnlineStage>('lobby')
  const [onlineMatch, setOnlineMatch] = useState<CaroOnlineMatch | null>(null)
  const [opponentProfile, setOpponentProfile] = useState<PlayerProfile | null>(null)
  const [isOnlineBusy, setIsOnlineBusy] = useState<boolean>(false)
  const [onlineError, setOnlineError] = useState<string | null>(null)
  const [isSubmittingOnlineMove, setIsSubmittingOnlineMove] = useState<boolean>(false)
  const [turnCountdownSec, setTurnCountdownSec] = useState<number | null>(null)

  // Refs đồng bộ cho các callback bất đồng bộ & Realtime
  const userRef = useRef<User | null>(user)
  const profileRef = useRef<PlayerProfile | null>(profile)
  const refreshProfileRef = useRef(refreshProfile)
  const setProfileImmediateRef = useRef(setProfileImmediate)

  const pveMatchStartTimeRef = useRef<number>(0)
  const pveTotalMovesRef = useRef<number>(0)
  const aiMoveTimerRef = useRef<number | null>(null)

  const onlineStageRef = useRef<CaroOnlineStage>(onlineStage)
  const onlineMatchRef = useRef<CaroOnlineMatch | null>(onlineMatch)
  const prevOnlineBoardRef = useRef<CaroBoard | null>(null)
  const prevOnlineRoundRef = useRef<number>(1)
  const mySubmittedOnlineRpsRef = useRef<RpsChoice | null>(null)
  const animatedOnlineRpsWinMatchIdRef = useRef<string>('')
  const isAnimatingOnlineRpsRef = useRef<boolean>(false)
  const finalizedOnlineMatchIdRef = useRef<string>('')
  const claimedTimeoutKeyRef = useRef<string>('')
  const localTurnAnchorMsRef = useRef<number>(0)
  const prevTurnSignatureRef = useRef<string>('')

  useEffect(() => {
    userRef.current = user
    profileRef.current = profile
    refreshProfileRef.current = refreshProfile
    setProfileImmediateRef.current = setProfileImmediate
  }, [profile, refreshProfile, setProfileImmediate, user])

  useEffect(() => {
    onlineStageRef.current = onlineStage
    onlineMatchRef.current = onlineMatch
  }, [onlineMatch, onlineStage])

  useEffect(() => {
    pveTotalMovesRef.current = pveTotalPlayerMoves
  }, [pveTotalPlayerMoves])

  useEffect(() => {
    if (!roundToast) return
    const t = window.setTimeout(() => setRoundToast(null), 4500)
    return () => window.clearTimeout(t)
  }, [roundToast])

  const clearAllRpsTimers = useCallback(() => {
    for (const id of rpsTimersRef.current) {
      window.clearTimeout(id)
    }
    rpsTimersRef.current = []
    isAnimatingOnlineRpsRef.current = false
  }, [])

  const resetRpsVisualState = useCallback(() => {
    clearAllRpsTimers()
    setRpsVisualPhase('choosing')
    setRpsPumpBeat(0)
    setRpsSelectedChoice(null)
    setRpsRevealedMine(null)
    setRpsRevealedOpp(null)
    setRpsRevealOutcome(null)
    setRpsStatusMessage(null)
  }, [clearAllRpsTimers])

  /**
   * Chuỗi diễn hoạt 2 bàn tay nhún 3 nhịp "1... 2... 3..." (~1.17s) rồi đồng loạt mở tay công bố kết quả
   */
  const playRpsHandShowdown = useCallback(
    (params: {
      myChoice: RpsChoice
      oppChoice: RpsChoice
      outcome: 'win' | 'lose' | 'draw'
      revealMessage: string
      onAfterWinOrLose?: () => void
    }) => {
      clearAllRpsTimers()
      setRpsSelectedChoice(params.myChoice)
      setRpsRevealedMine(null)
      setRpsRevealedOpp(null)
      setRpsRevealOutcome(null)
      setRpsStatusMessage('Oẳn... tù... tì... ra cái gì ra cái này!')
      setRpsVisualPhase('pumping')

      // Nhịp 1 (0ms)
      setRpsPumpBeat(1)
      soundManager.playRpsBeat(1)

      // Nhịp 2 (390ms)
      const t2 = window.setTimeout(() => {
        setRpsPumpBeat(2)
        soundManager.playRpsBeat(2)
      }, 390)

      // Nhịp 3 (780ms)
      const t3 = window.setTimeout(() => {
        setRpsPumpBeat(3)
        soundManager.playRpsBeat(3)
      }, 780)

      // Mở tay đồng loạt sau nhịp thứ 3 (1170ms)
      const tReveal = window.setTimeout(() => {
        setRpsPumpBeat(0)
        setRpsVisualPhase('revealed')
        setRpsRevealedMine(params.myChoice)
        setRpsRevealedOpp(params.oppChoice)
        setRpsRevealOutcome(params.outcome)
        setRpsStatusMessage(params.revealMessage)
        soundManager.playRpsReveal(params.outcome)

        if (params.outcome === 'draw') {
          setRpsSelectedChoice(null)
          isAnimatingOnlineRpsRef.current = false
        } else if (params.onAfterWinOrLose) {
          const tFinish = window.setTimeout(() => {
            isAnimatingOnlineRpsRef.current = false
            params.onAfterWinOrLose?.()
          }, 1350)
          rpsTimersRef.current.push(tFinish)
        }
      }, 1170)

      rpsTimersRef.current.push(t2, t3, tReveal)
    },
    [clearAllRpsTimers],
  )

  // Kích hoạt hiệu ứng Cánh tay cầm bút viết nét X / O + Âm thanh tiếng bút sột soạt
  const triggerPenWriteEffect = useCallback((row: number, col: number, mark: CaroMark) => {
    penAnimCounterRef.current += 1
    const animKey = penAnimCounterRef.current
    setActivePenAnim({ row, col, mark, animKey })
    soundManager.playPenWrite(mark)

    if (penClearTimerRef.current !== null) {
      window.clearTimeout(penClearTimerRef.current)
    }
    penClearTimerRef.current = window.setTimeout(() => {
      setActivePenAnim((cur) => (cur?.animKey === animKey ? null : cur))
    }, 460)
  }, [])

  const handleToggleSound = useCallback(() => {
    const next = soundManager.toggle()
    setIsSoundEnabled(next)
  }, [])

  // ==================== XỬ LÝ CHẾ ĐỘ 1: ĐÁNH VỚI MÁY (PvE) ====================
  const resetPveMatch = useCallback(
    (nextDiff?: CaroAiDifficulty) => {
      if (aiMoveTimerRef.current !== null) {
        window.clearTimeout(aiMoveTimerRef.current)
        aiMoveTimerRef.current = null
      }
      resetRpsVisualState()
      if (nextDiff) {
        setDifficulty(nextDiff)
      }
      setPveStage('rps')
      setPveBoard(createEmptyCaroBoard())
      setPveLastMove(null)
      setActivePenAnim(null)
      setPveMyMark('X')
      setPveTurnMark('X')
      setPveMyScore(0)
      setPveAiScore(0)
      setPveRoundNumber(1)
      setPveTotalPlayerMoves(0)
      pveTotalMovesRef.current = 0
      setPveLastXpEarned(null)
      setPveLeveledUp(false)
      setRoundToast(null)
      pveMatchStartTimeRef.current = Date.now()
    },
    [resetRpsVisualState],
  )

  const handleSelectDifficulty = useCallback(
    (diff: CaroAiDifficulty) => {
      if (diff === difficulty) return
      resetPveMatch(diff)
    },
    [difficulty, resetPveMatch],
  )

  const handlePickPveRps = useCallback(
    (myChoice: RpsChoice) => {
      if (rpsVisualPhase === 'pumping') return
      if (rpsVisualPhase === 'revealed' && rpsRevealOutcome !== 'draw') return

      const aiChoice = RPS_CHOICES[Math.floor(Math.random() * RPS_CHOICES.length)]
      const rawRes = resolveRpsWinner(myChoice, aiChoice)

      if (rawRes === 'draw') {
        playRpsHandShowdown({
          myChoice,
          oppChoice: aiChoice,
          outcome: 'draw',
          revealMessage: `Cả hai cùng ra ${RPS_LABELS[myChoice].title} ${RPS_LABELS[myChoice].emoji} — Hòa! Chọn lại nhé!`,
        })
        return
      }

      const humanWon = rawRes === 'a'
      const assignedHumanMark: CaroMark = humanWon ? 'X' : 'O'
      setPveMyMark(assignedHumanMark)
      setPveTurnMark('X')

      playRpsHandShowdown({
        myChoice,
        oppChoice: aiChoice,
        outcome: humanWon ? 'win' : 'lose',
        revealMessage: humanWon
          ? 'Bạn thắng Oẳn tù tì! Tay Cam • Bút X của bạn đi trước ở Ván 1/3.'
          : 'Máy AI thắng Oẳn tù tì! Máy đi trước (X), bạn cầm Tay Ngọc • Bút O ở Ván 1/3.',
        onAfterWinOrLose: () => {
          pveMatchStartTimeRef.current = Date.now()
          setPveBoard(createEmptyCaroBoard())
          setPveLastMove(null)
          setPveRoundNumber(1)
          setPveStage('playing')
        },
      })
    },
    [playRpsHandShowdown, rpsRevealOutcome, rpsVisualPhase],
  )

  const finalizePvePlacedBoard = useCallback(
    (
      nextBoard: CaroBoard,
      placedCoord: CaroCoord,
      placedMark: CaroMark,
      currentMyMark: CaroMark,
      curMyScore: number,
      curAiScore: number,
      curRound: number,
      curDifficulty: CaroAiDifficulty,
      updatedPlayerMoves: number,
    ) => {
      setPveBoard(nextBoard)
      setPveLastMove(placedCoord)
      triggerPenWriteEffect(placedCoord.row, placedCoord.col, placedMark)

      const winLine = findCaroWinningLine(nextBoard)
      if (winLine) {
        const humanWonRound = winLine.mark === currentMyMark
        const nextMyScore = humanWonRound ? curMyScore + 1 : curMyScore
        const nextAiScore = humanWonRound ? curAiScore : curAiScore + 1
        setPveMyScore(nextMyScore)
        setPveAiScore(nextAiScore)
        setPveLastRoundLoser(humanWonRound ? 'ai' : 'human')

        if (nextMyScore >= 2 || nextAiScore >= 2) {
          setPveStage('finished')
          if (nextMyScore >= 2) {
            fireCelebrationConfetti('grand')
            soundManager.playCelebrationFanfare()

            const activeUser = userRef.current
            if (activeUser) {
              setIsSubmittingPveXp(true)
              void submitCaroAiMatchScore({
                user: activeUser,
                prevProfile: profileRef.current,
                difficulty: curDifficulty,
                playerScore: nextMyScore,
                aiScore: nextAiScore,
                totalMoves: Math.max(5, updatedPlayerMoves),
                durationMs: Math.max(1000, Date.now() - pveMatchStartTimeRef.current),
              })
                .then((res) => {
                  if (res) {
                    setPveLastXpEarned(res.xpEarned)
                    setPveLeveledUp(res.leveledUp)
                    setProfileImmediateRef.current(res.updatedProfile)
                  }
                })
                .finally(() => {
                  setIsSubmittingPveXp(false)
                })
            }
          } else {
            soundManager.playSolvedChime()
          }
        } else {
          setPveStage('round_end')
          soundManager.playSolvedChime()
          setRoundToast(
            humanWonRound
              ? `Tuyệt vời! Bạn thắng Ván ${curRound}/3 (Tỉ số ${nextMyScore} – ${nextAiScore}).`
              : `Máy AI thắng Ván ${curRound}/3 (Tỉ số ${nextMyScore} – ${nextAiScore}). Ván sau bạn được đi trước (X)!`,
          )
        }
        return
      }

      if (isCaroBoardFull(nextBoard)) {
        setRoundToast(
          'Bàn cờ 15×15 đã kín ô (Hòa ván) — Bắt đầu lại ván đấu với lượt đi đảo chiều!',
        )
        window.setTimeout(() => {
          setPveBoard(createEmptyCaroBoard())
          setPveLastMove(null)
          setPveMyMark((m) => (m === 'X' ? 'O' : 'X'))
          setPveTurnMark('X')
        }, 1100)
        return
      }

      setPveTurnMark(placedMark === 'X' ? 'O' : 'X')
    },
    [triggerPenWriteEffect],
  )

  const handleSelectPveCell = useCallback(
    (row: number, col: number) => {
      if (pveStage !== 'playing') return
      if (pveTurnMark !== pveMyMark) return
      if (pveBoard[row]?.[col] !== null) return

      const nextBoard = cloneCaroBoard(pveBoard)
      nextBoard[row][col] = pveMyMark
      const nextMoves = pveTotalMovesRef.current + 1
      pveTotalMovesRef.current = nextMoves
      setPveTotalPlayerMoves(nextMoves)

      finalizePvePlacedBoard(
        nextBoard,
        { row, col },
        pveMyMark,
        pveMyMark,
        pveMyScore,
        pveAiScore,
        pveRoundNumber,
        difficulty,
        nextMoves,
      )
    },
    [
      difficulty,
      finalizePvePlacedBoard,
      pveAiScore,
      pveBoard,
      pveMyMark,
      pveMyScore,
      pveRoundNumber,
      pveStage,
      pveTurnMark,
    ],
  )

  useEffect(() => {
    if (gameMode !== 'pve' || pveStage !== 'playing') return
    if (pveTurnMark === pveMyMark) return

    const aiMark: CaroMark = pveMyMark === 'X' ? 'O' : 'X'

    const timer = window.setTimeout(() => {
      const boardCopy = cloneCaroBoard(pveBoard)
      const chosen = chooseCaroAiMove(boardCopy, aiMark, difficulty)
      if (boardCopy[chosen.row]?.[chosen.col] !== null) return
      boardCopy[chosen.row][chosen.col] = aiMark

      finalizePvePlacedBoard(
        boardCopy,
        chosen,
        aiMark,
        pveMyMark,
        pveMyScore,
        pveAiScore,
        pveRoundNumber,
        difficulty,
        pveTotalMovesRef.current,
      )
    }, 480)

    aiMoveTimerRef.current = timer
    return () => {
      window.clearTimeout(timer)
    }
  }, [
    difficulty,
    finalizePvePlacedBoard,
    gameMode,
    pveAiScore,
    pveBoard,
    pveMyMark,
    pveMyScore,
    pveRoundNumber,
    pveStage,
    pveTurnMark,
  ])

  const handleNextPveRound = useCallback(() => {
    if (pveStage !== 'round_end') return
    const nextHumanMark: CaroMark = pveLastRoundLoser === 'human' ? 'X' : 'O'
    setPveMyMark(nextHumanMark)
    setPveTurnMark('X')
    setPveBoard(createEmptyCaroBoard())
    setPveLastMove(null)
    setActivePenAnim(null)
    setPveRoundNumber((r) => Math.min(3, r + 1))
    setPveStage('playing')
  }, [pveLastRoundLoser, pveStage])

  // ==================== XỬ LÝ CHẾ ĐỘ 2: ĐẤU ONLINE 1v1 REALTIME ====================
  const resetOnlineToLobby = useCallback(() => {
    const curMatch = onlineMatchRef.current
    const curUser = userRef.current
    if (
      curMatch &&
      curUser &&
      onlineStageRef.current === 'waiting' &&
      curMatch.player1Id === curUser.id
    ) {
      void cancelWaitingCaroMatch(curMatch.id, curUser.id)
    }

    resetRpsVisualState()
    onlineStageRef.current = 'lobby'
    onlineMatchRef.current = null
    prevOnlineBoardRef.current = null
    prevOnlineRoundRef.current = 1
    mySubmittedOnlineRpsRef.current = null
    setOnlineStage('lobby')
    setOnlineMatch(null)
    setOpponentProfile(null)
    setOnlineError(null)
    setTurnCountdownSec(null)
    setIsSubmittingOnlineMove(false)
  }, [resetRpsVisualState])

  const processIncomingOnlineMatch = useCallback(
    (nextMatch: CaroOnlineMatch) => {
      const prevBoard = prevOnlineBoardRef.current
      const prevRound = prevOnlineRoundRef.current

      const newlyPlaced = diffLastPlacedCell(prevBoard, nextMatch.board)
      if (newlyPlaced) {
        triggerPenWriteEffect(newlyPlaced.row, newlyPlaced.col, newlyPlaced.mark)
      }

      prevOnlineBoardRef.current = cloneCaroBoard(nextMatch.board)
      prevOnlineRoundRef.current = nextMatch.roundNumber

      setOnlineMatch(nextMatch)
      onlineMatchRef.current = nextMatch

      const myId = userRef.current?.id ?? ''
      const oppId =
        nextMatch.player1Id === myId ? nextMatch.player2Id : nextMatch.player1Id

      if (oppId) {
        void fetchCaroProfileByUserId(oppId).then((prof) => {
          if (prof) setOpponentProfile(prof)
        })
      }

      if (nextMatch.status === 'cancelled') {
        resetRpsVisualState()
        onlineStageRef.current = 'lobby'
        setOnlineStage('lobby')
        setOnlineMatch(null)
        setOnlineError('Phòng đấu Cờ Caro đã bị hủy.')
        return
      }

      if (nextMatch.status === 'playing' && nextMatch.roundNumber > prevRound) {
        const amP1 = nextMatch.player1Id === myId
        const mySc = amP1 ? nextMatch.player1Score : nextMatch.player2Score
        const oppSc = amP1 ? nextMatch.player2Score : nextMatch.player1Score
        soundManager.playSolvedChime()
        setRoundToast(
          `Bắt đầu Ván ${nextMatch.roundNumber}/3! Tỉ số hiện tại: ${mySc} – ${oppSc} (Người thua ván trước đi trước X).`,
        )
      }

      if (nextMatch.status === 'finished') {
        clearAllRpsTimers()
        if (finalizedOnlineMatchIdRef.current !== nextMatch.id) {
          finalizedOnlineMatchIdRef.current = nextMatch.id
          onlineStageRef.current = 'finished'
          setOnlineStage('finished')
          setTurnCountdownSec(null)

          if (myId && nextMatch.winnerId === myId) {
            fireCelebrationConfetti('grand')
            soundManager.playCelebrationFanfare()
          } else {
            soundManager.playSolvedChime()
          }

          void refreshProfileRef.current()
          if (oppId) {
            void fetchCaroProfileByUserId(oppId).then((prof) => {
              if (prof) setOpponentProfile(prof)
            })
          }
        }
        return
      }

      if (nextMatch.status === 'waiting') {
        onlineStageRef.current = 'waiting'
        setOnlineStage('waiting')
        return
      }

      const amP1 = nextMatch.player1Id === myId
      const dbMyRps = amP1 ? nextMatch.player1Rps : nextMatch.player2Rps
      const dbOppRps = amP1 ? nextMatch.player2Rps : nextMatch.player1Rps

      // Trạng thái Oẳn tù tì trực tuyến
      if (nextMatch.status === 'rps') {
        onlineStageRef.current = 'rps'
        setOnlineStage('rps')

        if (isAnimatingOnlineRpsRef.current) return

        // Trường hợp cả 2 cùng chọn giống nhau (Hòa): kích hoạt nhún 1-2-3 rồi mở tay báo Hòa!
        if (dbMyRps && dbOppRps && dbMyRps === dbOppRps) {
          isAnimatingOnlineRpsRef.current = true
          mySubmittedOnlineRpsRef.current = null
          playRpsHandShowdown({
            myChoice: dbMyRps,
            oppChoice: dbOppRps,
            outcome: 'draw',
            revealMessage: `Cả hai cùng chọn ${RPS_LABELS[dbMyRps].title}! Hòa rồi — chọn lại nhé!`,
          })
          return
        }

        // Trường hợp RPC tự xóa lựa chọn về null ngay khi hòa
        if (!dbMyRps && !dbOppRps && mySubmittedOnlineRpsRef.current !== null) {
          const tiedChoice = mySubmittedOnlineRpsRef.current
          isAnimatingOnlineRpsRef.current = true
          mySubmittedOnlineRpsRef.current = null
          playRpsHandShowdown({
            myChoice: tiedChoice,
            oppChoice: tiedChoice,
            outcome: 'draw',
            revealMessage: `Cả hai cùng chọn ${RPS_LABELS[tiedChoice].title}! Hòa rồi — chọn lại nhé!`,
          })
          return
        }

        if (dbMyRps && !dbOppRps) {
          setRpsSelectedChoice(dbMyRps)
          setRpsVisualPhase('waiting_opponent')
          setRpsStatusMessage('Đã chốt lựa chọn! Đang chờ đối thủ ra tay...')
        }
        return
      }

      // Khi chuyển từ Oẳn tù tì sang bắt đầu Ván 1 (0 quân trên bàn): diễn hoạt 1-2-3 mở tay công bố người đi trước!
      const { total: stoneTotal } = countCaroStones(nextMatch.board)
      if (
        nextMatch.roundNumber === 1 &&
        stoneTotal === 0 &&
        animatedOnlineRpsWinMatchIdRef.current !== nextMatch.id &&
        (mySubmittedOnlineRpsRef.current !== null || dbMyRps !== null)
      ) {
        animatedOnlineRpsWinMatchIdRef.current = nextMatch.id
        isAnimatingOnlineRpsRef.current = true
        onlineStageRef.current = 'rps'
        setOnlineStage('rps')

        const didIWinRps = nextMatch.xPlayerId
          ? nextMatch.xPlayerId === myId
          : nextMatch.currentTurnPlayerId === myId

        const finalMyPick = dbMyRps ?? mySubmittedOnlineRpsRef.current ?? 'rock'
        const finalOppPick =
          dbOppRps ?? inferOpponentRpsFromOutcome(finalMyPick, didIWinRps ? 'win' : 'lose')
        mySubmittedOnlineRpsRef.current = null

        playRpsHandShowdown({
          myChoice: finalMyPick,
          oppChoice: finalOppPick,
          outcome: didIWinRps ? 'win' : 'lose',
          revealMessage: didIWinRps
            ? 'Bạn thắng Oẳn tù tì! Bạn cầm Tay Cam • Bút X đi trước ở Ván 1/3.'
            : 'Đối thủ thắng Oẳn tù tì và đi trước (X)! Bạn cầm Tay Ngọc • Bút O.',
          onAfterWinOrLose: () => {
            onlineStageRef.current = 'playing'
            setOnlineStage('playing')
          },
        })
        return
      }

      // Nếu đối thủ đã kịp đánh nước đầu tiên trên bàn cờ trong lúc hiệu ứng đang chạy, mở bàn cờ ngay
      if (stoneTotal > 0 && isAnimatingOnlineRpsRef.current) {
        clearAllRpsTimers()
      }

      if (!isAnimatingOnlineRpsRef.current) {
        onlineStageRef.current = 'playing'
        setOnlineStage('playing')
      }
    },
    [clearAllRpsTimers, playRpsHandShowdown, resetRpsVisualState, triggerPenWriteEffect],
  )

  const activeCaroMatchId =
    gameMode === 'online' &&
    onlineMatch &&
    onlineStage !== 'lobby' &&
    onlineStage !== 'finished'
      ? onlineMatch.id
      : null

  useEffect(() => {
    if (!activeCaroMatchId) return
    return subscribeToCaroMatchRealtime(activeCaroMatchId, processIncomingOnlineMatch)
  }, [activeCaroMatchId, processIncomingOnlineMatch])

  // Đồng hồ đếm ngược 60 giây mỗi lượt trong chế độ Đấu Online 1v1
  useEffect(() => {
    if (
      gameMode !== 'online' ||
      !onlineMatch ||
      (onlineStage !== 'playing' && onlineStage !== 'rps')
    ) {
      return
    }

    const stoneSum = onlineMatch.board.reduce(
      (acc, r) => acc + r.filter((c) => c !== null).length,
      0,
    )
    const turnSig = `${onlineMatch.id}:${onlineStage}:${onlineMatch.roundNumber}:${stoneSum}:${onlineMatch.currentTurnPlayerId ?? ''}:${onlineMatch.player1Rps ?? ''}:${onlineMatch.player2Rps ?? ''}`

    if (prevTurnSignatureRef.current !== turnSig) {
      prevTurnSignatureRef.current = turnSig
      localTurnAnchorMsRef.current = Date.now()
    }

    let baseStartMs = localTurnAnchorMsRef.current
    if (onlineMatch.turnStartedAt) {
      const parsed = new Date(onlineMatch.turnStartedAt).getTime()
      if (Number.isFinite(parsed)) {
        baseStartMs = parsed
      }
    }

    const deadlineMs = baseStartMs + ONLINE_TURN_TIMEOUT_MS
    const myId = userRef.current?.id ?? ''
    const amP1 = onlineMatch.player1Id === myId
    const myRps = amP1 ? onlineMatch.player1Rps : onlineMatch.player2Rps
    const oppRps = amP1 ? onlineMatch.player2Rps : onlineMatch.player1Rps

    const isOpponentHoldingUp =
      (onlineStage === 'playing' &&
        Boolean(onlineMatch.currentTurnPlayerId) &&
        onlineMatch.currentTurnPlayerId !== myId) ||
      (onlineStage === 'rps' && myRps !== null && oppRps === null)

    const tick = () => {
      const remMs = Math.min(ONLINE_TURN_TIMEOUT_MS, Math.max(0, deadlineMs - Date.now()))
      const sec = Math.ceil(remMs / 1000)
      setTurnCountdownSec(sec)

      if (remMs <= 0 && isOpponentHoldingUp && claimedTimeoutKeyRef.current !== turnSig) {
        claimedTimeoutKeyRef.current = turnSig
        void claimCaroTimeoutRpc(onlineMatch.id).then((updated) => {
          if (updated) {
            processIncomingOnlineMatch(updated)
          }
        })
      }
    }

    const initId = window.setTimeout(tick, 0)
    const intervalId = window.setInterval(tick, 300)

    return () => {
      window.clearTimeout(initId)
      window.clearInterval(intervalId)
    }
  }, [gameMode, onlineMatch, onlineStage, processIncomingOnlineMatch])

  useEffect(() => {
    return () => {
      const m = onlineMatchRef.current
      const u = userRef.current
      if (m && u && onlineStageRef.current === 'waiting' && m.player1Id === u.id) {
        void cancelWaitingCaroMatch(m.id, u.id)
      }
      clearAllRpsTimers()
      if (aiMoveTimerRef.current !== null) window.clearTimeout(aiMoveTimerRef.current)
      if (penClearTimerRef.current !== null) window.clearTimeout(penClearTimerRef.current)
    }
  }, [clearAllRpsTimers])

  const handleSelectGameMode = useCallback(
    (nextMode: CaroGameMode) => {
      if (nextMode === gameMode) return
      resetOnlineToLobby()
      resetRpsVisualState()
      setActivePenAnim(null)
      setGameMode(nextMode)
    },
    [gameMode, resetOnlineToLobby, resetRpsVisualState],
  )

  const handleOnlineQuickMatch = useCallback(async () => {
    if (!user) return
    setOnlineError(null)
    setIsOnlineBusy(true)
    resetOnlineToLobby()
    try {
      const m = await findOrCreateCaroQuickMatch(user.id)
      processIncomingOnlineMatch(m)
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Không thể tìm trận Cờ Caro lúc này.')
    } finally {
      setIsOnlineBusy(false)
    }
  }, [processIncomingOnlineMatch, resetOnlineToLobby, user])

  const handleCreatePrivateRoom = useCallback(async () => {
    if (!user) return
    setOnlineError(null)
    setIsOnlineBusy(true)
    resetOnlineToLobby()
    try {
      const m = await createPrivateCaroMatch(user.id)
      processIncomingOnlineMatch(m)
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Không thể tạo phòng riêng.')
    } finally {
      setIsOnlineBusy(false)
    }
  }, [processIncomingOnlineMatch, resetOnlineToLobby, user])

  const handleJoinPrivateRoom = useCallback(
    async (code: string) => {
      if (!user) return
      setOnlineError(null)
      setIsOnlineBusy(true)
      try {
        const m = await joinCaroMatchByRoomCode(user.id, code)
        processIncomingOnlineMatch(m)
      } catch (err) {
        setOnlineError(err instanceof Error ? err.message : 'Không thể vào phòng.')
      } finally {
        setIsOnlineBusy(false)
      }
    },
    [processIncomingOnlineMatch, user],
  )

  // Tự động đưa Chủ phòng hoặc Bạn được mời vào thẳng phòng đấu Cờ Caro 1v1 từ lời mời Realtime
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
      resetOnlineToLobby()
      resetRpsVisualState()
      setActivePenAnim(null)
      setGameMode('online')
      setOnlineError(null)
      setIsOnlineBusy(true)

      if (hostMatchId) {
        void fetchCaroMatchById(hostMatchId)
          .then((m) => {
            if (!m) {
              setOnlineError('Không tìm thấy phòng chờ Cờ Caro vừa tạo.')
              return
            }
            processIncomingOnlineMatch(m)
          })
          .catch((err: unknown) => {
            setOnlineError(err instanceof Error ? err.message : 'Không thể mở phòng chờ.')
          })
          .finally(() => {
            setIsOnlineBusy(false)
          })
      } else if (joinRoomCode) {
        void joinCaroMatchByRoomCode(user.id, joinRoomCode)
          .then((m) => {
            processIncomingOnlineMatch(m)
          })
          .catch((err: unknown) => {
            setOnlineError(
              err instanceof Error ? err.message : 'Không thể tham gia phòng Cờ Caro được mời.',
            )
          })
          .finally(() => {
            setIsOnlineBusy(false)
          })
      }
    }, 0)

    return () => window.clearTimeout(timer)
  }, [
    processIncomingOnlineMatch,
    resetOnlineToLobby,
    resetRpsVisualState,
    searchParams,
    setSearchParams,
    user,
  ])

  const handlePickOnlineRps = useCallback(
    async (choice: RpsChoice) => {
      if (!onlineMatch || isOnlineBusy || rpsVisualPhase === 'pumping') return
      setOnlineError(null)
      setIsOnlineBusy(true)
      mySubmittedOnlineRpsRef.current = choice
      setRpsSelectedChoice(choice)
      setRpsVisualPhase('waiting_opponent')
      setRpsStatusMessage('Đã chốt lựa chọn! Đang chờ đối thủ ra tay...')
      soundManager.playTurnClick({ isFast: true })
      try {
        const { match: updated, errorMessage } = await submitCaroRpsRpc(onlineMatch.id, choice)
        if (errorMessage) {
          setOnlineError(errorMessage)
          setRpsVisualPhase('choosing')
        }
        if (updated) {
          processIncomingOnlineMatch(updated)
        }
      } finally {
        setIsOnlineBusy(false)
      }
    },
    [isOnlineBusy, onlineMatch, processIncomingOnlineMatch, rpsVisualPhase],
  )

  const handleSelectOnlineCell = useCallback(
    async (row: number, col: number) => {
      if (!onlineMatch || !user || onlineStage !== 'playing' || isSubmittingOnlineMove) return
      if (onlineMatch.currentTurnPlayerId !== user.id) return
      if (onlineMatch.board[row]?.[col] !== null) return

      const myOnlineMark: CaroMark =
        onlineMatch.xPlayerId === user.id ||
        (!onlineMatch.xPlayerId && onlineMatch.player1Id === user.id)
          ? 'X'
          : 'O'

      const optimisticBoard = cloneCaroBoard(onlineMatch.board)
      optimisticBoard[row][col] = myOnlineMark
      prevOnlineBoardRef.current = cloneCaroBoard(optimisticBoard)
      setOnlineMatch({
        ...onlineMatch,
        board: optimisticBoard,
        lastMove: { row, col },
        currentTurnPlayerId:
          onlineMatch.player1Id === user.id ? onlineMatch.player2Id : onlineMatch.player1Id,
      })
      triggerPenWriteEffect(row, col, myOnlineMark)

      setIsSubmittingOnlineMove(true)
      setOnlineError(null)
      try {
        const { match: updated, errorMessage } = await makeCaroMoveRpc({
          matchId: onlineMatch.id,
          row,
          col,
        })
        if (errorMessage) {
          setOnlineError(errorMessage)
        }
        if (updated) {
          processIncomingOnlineMatch(updated)
        }
      } finally {
        setIsSubmittingOnlineMove(false)
      }
    },
    [
      isSubmittingOnlineMove,
      onlineMatch,
      onlineStage,
      processIncomingOnlineMatch,
      triggerPenWriteEffect,
      user,
    ],
  )

  // ==================== TỔNG HỢP DỮ LIỆU HIỂN THỊ BÀN CỜ & THANH TỈ SỐ ====================
  const myUserId = user?.id ?? ''
  const myDisplayName = profile?.displayName ?? 'Bạn'
  const myCaroWins = profile?.caroWins ?? 0

  const onlineAmP1 = Boolean(onlineMatch && onlineMatch.player1Id === myUserId)
  const onlineMyMark: CaroMark =
    onlineMatch && myUserId
      ? onlineMatch.xPlayerId
        ? onlineMatch.xPlayerId === myUserId
          ? 'X'
          : 'O'
        : onlineAmP1
          ? 'X'
          : 'O'
      : 'X'

  const activeBoard = gameMode === 'pve' ? pveBoard : onlineMatch?.board ?? createEmptyCaroBoard()
  const activeLastMove = gameMode === 'pve' ? pveLastMove : onlineMatch?.lastMove ?? null
  const activeWinningLine = useMemo(() => findCaroWinningLine(activeBoard), [activeBoard])

  const activeTurnMark: CaroMark = useMemo(() => {
    if (gameMode === 'pve') return pveTurnMark
    const { countX, countO } = countCaroStones(activeBoard)
    return countX === countO ? 'X' : 'O'
  }, [activeBoard, gameMode, pveTurnMark])

  const canInteractBoard =
    gameMode === 'pve'
      ? pveStage === 'playing' && pveTurnMark === pveMyMark
      : onlineStage === 'playing' &&
        Boolean(onlineMatch && myUserId && onlineMatch.currentTurnPlayerId === myUserId) &&
        !isSubmittingOnlineMove

  const headerMyScore =
    gameMode === 'pve'
      ? pveMyScore
      : onlineMatch
        ? onlineAmP1
          ? onlineMatch.player1Score
          : onlineMatch.player2Score
        : 0

  const headerOppScore =
    gameMode === 'pve'
      ? pveAiScore
      : onlineMatch
        ? onlineAmP1
          ? onlineMatch.player2Score
          : onlineMatch.player1Score
        : 0

  const headerRound = gameMode === 'pve' ? pveRoundNumber : onlineMatch?.roundNumber ?? 1

  const headerIsMyTurn =
    gameMode === 'pve'
      ? pveTurnMark === pveMyMark
      : Boolean(onlineMatch && myUserId && onlineMatch.currentTurnPlayerId === myUserId)

  const showScoreHeader =
    gameMode === 'pve' ||
    (gameMode === 'online' &&
      (onlineStage === 'rps' || onlineStage === 'playing' || onlineStage === 'finished'))

  const aiDisplayName = difficulty === 'hard' ? 'Máy AI (Khó)' : 'Máy AI (Dễ)'
  const oppDisplayName =
    gameMode === 'pve' ? aiDisplayName : opponentProfile?.displayName ?? 'Kỳ thủ đối phương'

  return (
    <div className="min-h-[calc(100dvh-64px)] w-full bg-[#FAF7F2] text-stone-800">
      {/* Thanh công cụ phụ của game Cờ Caro Đấu Trí */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DFD3] bg-[#F5EFE6]/85 px-3 py-2 backdrop-blur-sm sm:px-5">
        <div className="flex items-center gap-2">
          <Grid3X3 className="h-4 w-4 shrink-0 text-amber-600" />
          <span className="text-xs font-extrabold text-stone-800 sm:text-sm">
            Cờ Caro Đấu Trí
          </span>
          <span className="hidden text-xs text-stone-500 md:inline">
            • Bàn giấy 15×15 • Oẳn tù tì 2 tay &amp; BO3 chạm 2
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleSound}
            title={isSoundEnabled ? 'Tắt âm thanh tiếng bút & nhịp' : 'Bật âm thanh tiếng bút & nhịp'}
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
            <span className="hidden sm:inline">Âm bút</span>
          </button>

          {/* Bộ chuyển 2 chế độ: Đánh với Máy (PvE) | Đấu Online (1v1) */}
          <div className="flex items-center gap-1 rounded-xl border border-[#E6DFD3] bg-[#FFFDF9] p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => handleSelectGameMode('pve')}
              className={`flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold transition sm:px-3.5 ${
                gameMode === 'pve'
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'text-stone-600 hover:bg-[#F5EFE6] hover:text-stone-800'
              }`}
            >
              <Bot className="h-3.5 w-3.5 shrink-0" />
              <span>Đánh với Máy</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectGameMode('online')}
              className={`flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold transition sm:px-3.5 ${
                gameMode === 'online'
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

      {/* Bố cục chính của game Cờ Caro */}
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 p-3 sm:p-5 lg:flex-row lg:items-start">
        <section className="flex min-w-0 flex-1 flex-col gap-3.5">
          {roundToast && (
            <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-900 shadow-2xs sm:text-sm">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-600" />
              <span>{roundToast}</span>
            </div>
          )}

          {showScoreHeader && (
            <CaroScoreHeader
              myName={myDisplayName}
              myAvatarUrl={profile?.avatarUrl ?? null}
              myCaroWins={myCaroWins}
              myScore={headerMyScore}
              myMark={gameMode === 'pve' ? pveMyMark : onlineMyMark}
              opponentName={oppDisplayName}
              opponentAvatarUrl={gameMode === 'pve' ? null : opponentProfile?.avatarUrl ?? null}
              opponentCaroWins={gameMode === 'pve' ? null : opponentProfile?.caroWins ?? 0}
              isOpponentAi={gameMode === 'pve'}
              opponentScore={headerOppScore}
              roundNumber={headerRound}
              isMyTurn={headerIsMyTurn}
              isMatchActive={
                gameMode === 'pve' ? pveStage === 'playing' : onlineStage === 'playing'
              }
              turnCountdownSec={
                gameMode === 'online' && onlineStage === 'playing' ? turnCountdownSec : null
              }
            />
          )}

          {/* Sân khấu Oẳn tù tì 2 bàn tay đối diện nhau trước Ván 1 */}
          {gameMode === 'pve' && pveStage === 'rps' ? (
            <CaroRpsOverlay
              modeLabel={difficulty === 'hard' ? 'Đấu với Máy (Khó)' : 'Đấu với Máy (Dễ)'}
              myName={myDisplayName}
              opponentName={aiDisplayName}
              isOpponentAi
              phase={rpsVisualPhase}
              pumpBeat={rpsPumpBeat}
              selectedChoice={rpsSelectedChoice}
              revealedMyChoice={rpsRevealedMine}
              revealedOpponentChoice={rpsRevealedOpp}
              revealOutcome={rpsRevealOutcome}
              statusMessage={rpsStatusMessage}
              onPick={handlePickPveRps}
            />
          ) : gameMode === 'online' && onlineStage === 'rps' && onlineMatch ? (
            <CaroRpsOverlay
              modeLabel="Đấu Online 1v1"
              myName={myDisplayName}
              opponentName={oppDisplayName}
              isOpponentAi={false}
              phase={rpsVisualPhase}
              pumpBeat={rpsPumpBeat}
              selectedChoice={rpsSelectedChoice}
              revealedMyChoice={rpsRevealedMine}
              revealedOpponentChoice={rpsRevealedOpp}
              revealOutcome={rpsRevealOutcome}
              statusMessage={rpsStatusMessage}
              turnCountdownSec={turnCountdownSec}
              onPick={(c) => void handlePickOnlineRps(c)}
            />
          ) : null}

          {/* Bàn cờ giấy kẻ ô 15x15 với 2 Cánh tay cầm bút riêng biệt (X dưới trái cam vs O trên phải xanh ngọc) */}
          <CaroPaperBoard
            board={activeBoard}
            lastMove={activeLastMove}
            winningLine={activeWinningLine}
            activePenAnim={activePenAnim}
            currentTurnMark={activeTurnMark}
            myMark={gameMode === 'pve' ? pveMyMark : onlineMyMark}
            isOpponentAi={gameMode === 'pve'}
            canInteract={canInteractBoard}
            onSelectCell={(r, c) => {
              if (gameMode === 'pve') {
                handleSelectPveCell(r, c)
              } else {
                void handleSelectOnlineCell(r, c)
              }
            }}
          />
        </section>

        {/* Cột Phải: Bảng điều khiển chế độ, Sảnh Online 1v1 & Rank Caro */}
        <aside className="flex w-full min-w-0 shrink-0 flex-col gap-3.5 lg:w-[395px] xl:w-[420px]">
          <CaroSidePanel
            mode={gameMode}
            isLoggedIn={Boolean(user)}
            isConfigured={isConfigured}
            onSignInGoogle={() => void signInWithGoogle()}
            myProfile={profile}
            difficulty={difficulty}
            onSelectDifficulty={handleSelectDifficulty}
            pveStage={pveStage}
            pveMyScore={pveMyScore}
            pveAiScore={pveAiScore}
            pveRoundNumber={pveRoundNumber}
            pveLastXpEarned={pveLastXpEarned}
            pveLeveledUp={pveLeveledUp}
            isSubmittingPveXp={isSubmittingPveXp}
            onRestartPveMatch={() => resetPveMatch()}
            onNextPveRound={handleNextPveRound}
            onlineStage={onlineStage}
            onlineMatch={onlineMatch}
            opponentProfile={opponentProfile}
            isOnlineBusy={isOnlineBusy}
            onlineError={onlineError}
            onQuickMatch={() => void handleOnlineQuickMatch()}
            onCreatePrivateRoom={() => void handleCreatePrivateRoom()}
            onJoinPrivateRoom={(code) => void handleJoinPrivateRoom(code)}
            onCancelWaiting={resetOnlineToLobby}
            onBackToLobby={resetOnlineToLobby}
          />

          {gameMode === 'online' && onlineMatch && user && onlineStage !== 'lobby' && (
            <MatchChat
              key={onlineMatch.id}
              matchId={onlineMatch.id}
              gameType="caro"
              myUserId={user.id}
              opponentName={oppDisplayName}
            />
          )}
        </aside>
      </div>
    </div>
  )
}
