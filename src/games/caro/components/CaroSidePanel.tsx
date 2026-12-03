import {
  AlertTriangle,
  Bot,
  Brain,
  Check,
  Copy,
  Crown,
  DoorOpen,
  KeyRound,
  Loader2,
  PlusCircle,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { FriendActionButton } from '../../../components/FriendActionButton'
import { RubikRankProgressCard } from '../../../components/RubikRankBadge'
import type { CaroAiDifficulty } from '../../../lib/caro'
import type { CaroOnlineMatch } from '../../../lib/caroMatchmaking'
import { RUBIK_RANK_TIERS } from '../../../lib/rank'
import type { PlayerProfile } from '../../../lib/supabase'

export type CaroGameMode = 'pve' | 'online'
export type CaroPveStage = 'rps' | 'playing' | 'round_end' | 'finished'
export type CaroOnlineStage = 'lobby' | 'waiting' | 'rps' | 'playing' | 'finished'

interface CaroSidePanelProps {
  mode: CaroGameMode
  isLoggedIn: boolean
  isConfigured: boolean
  onSignInGoogle: () => void
  myProfile: PlayerProfile | null

  // PvE Props
  difficulty: CaroAiDifficulty
  onSelectDifficulty: (diff: CaroAiDifficulty) => void
  pveStage: CaroPveStage
  pveMyScore: number
  pveAiScore: number
  pveRoundNumber: number
  pveLastXpEarned: number | null
  pveLeveledUp: boolean
  isSubmittingPveXp: boolean
  onRestartPveMatch: () => void
  onNextPveRound: () => void

  // Online 1v1 Props
  onlineStage: CaroOnlineStage
  onlineMatch: CaroOnlineMatch | null
  opponentProfile: PlayerProfile | null
  isOnlineBusy: boolean
  onlineError: string | null
  onQuickMatch: () => void
  onCreatePrivateRoom: () => void
  onJoinPrivateRoom: (code: string) => void
  onCancelWaiting: () => void
  onBackToLobby: () => void
}

export function CaroSidePanel({
  mode,
  isLoggedIn,
  isConfigured,
  onSignInGoogle,
  myProfile,
  difficulty,
  onSelectDifficulty,
  pveStage,
  pveMyScore,
  pveAiScore,
  pveRoundNumber,
  pveLastXpEarned,
  pveLeveledUp,
  isSubmittingPveXp,
  onRestartPveMatch,
  onNextPveRound,
  onlineStage,
  onlineMatch,
  opponentProfile,
  isOnlineBusy,
  onlineError,
  onQuickMatch,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
  onCancelWaiting,
  onBackToLobby,
}: CaroSidePanelProps) {
  const [roomCodeInput, setRoomCodeInput] = useState('')
  const [copiedCode, setCopiedCode] = useState(false)

  const handleCopyCode = () => {
    if (!onlineMatch?.roomCode) return
    void navigator.clipboard.writeText(onlineMatch.roomCode).then(() => {
      setCopiedCode(true)
      window.setTimeout(() => setCopiedCode(false), 2000)
    })
  }

  // ==================== CHẾ ĐỘ 1: ĐÁNH VỚI MÁY (PvE) ====================
  if (mode === 'pve') {
    const pvePlayerWonMatch = pveStage === 'finished' && pveMyScore >= 2

    return (
      <div className="flex min-w-0 flex-col gap-3.5">
        {/* Chọn độ khó AI */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-amber-800 uppercase">
              <Bot className="h-4 w-4 text-amber-600" />
              <span>Đấu với Máy AI (BO3)</span>
            </span>
            <span className="rounded-full border border-teal-300 bg-teal-50 px-2.5 py-0.5 text-[11px] font-extrabold text-teal-800">
              {difficulty === 'hard' ? 'Thắng BO3: +40 XP' : 'Thắng BO3: +20 XP'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onSelectDifficulty('easy')}
              className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                difficulty === 'easy'
                  ? 'border-teal-500 bg-teal-50/75 shadow-2xs ring-1 ring-teal-400/40'
                  : 'border-[#E6DFD3] bg-[#FAF6EE] hover:border-teal-400/50'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-xs font-black text-stone-800">Mức Dễ</span>
                <span className="font-mono text-[10px] font-bold text-teal-700">+20 XP</span>
              </div>
              <span className="text-[11px] leading-snug text-stone-600">
                Đánh tự nhiên, chặn 3–4 cơ bản, phù hợp làm quen
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectDifficulty('hard')}
              className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                difficulty === 'hard'
                  ? 'border-amber-500 bg-amber-50/80 shadow-2xs ring-1 ring-amber-400/40'
                  : 'border-[#E6DFD3] bg-[#FAF6EE] hover:border-amber-400/60'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="flex items-center gap-1 text-xs font-black text-stone-800">
                  <Brain className="h-3.5 w-3.5 text-amber-600" />
                  <span>Mức Khó</span>
                </span>
                <span className="font-mono text-[10px] font-bold text-amber-700">+40 XP</span>
              </div>
              <span className="text-[11px] leading-snug text-stone-600">
                Nhận diện nước đôi, chặn 4 mở, tạo 3 mở sắc bén
              </span>
            </button>
          </div>

          {/* Thông báo kết thúc ván lẻ trong loạt BO3 */}
          {pveStage === 'round_end' && (
            <div className="flex flex-col gap-2.5 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5">
              <div className="text-xs font-extrabold text-amber-900">
                Kết thúc Ván {pveRoundNumber}/3! Tỉ số hiện tại: {pveMyScore} – {pveAiScore}
              </div>
              <p className="text-[11px] text-stone-700">
                Theo luật công bằng BO3, người thua ở ván vừa rồi sẽ được cầm quân{' '}
                <strong className="text-amber-700">X đi trước</strong> ở Ván {pveRoundNumber + 1}/3!
              </p>
              <button
                type="button"
                onClick={onNextPveRound}
                className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700"
              >
                <span>Bắt đầu Ván {pveRoundNumber + 1}/3 ngay</span>
              </button>
            </div>
          )}

          {/* Kết quả chung cuộc BO3 với Máy */}
          {pveStage === 'finished' && (
            <div
              className={`flex flex-col items-center gap-2 rounded-2xl border p-4 text-center ${
                pvePlayerWonMatch
                  ? 'border-amber-400 bg-gradient-to-br from-amber-50 via-[#FFFDF9] to-teal-50'
                  : 'border-[#E6DFD3] bg-[#FAF6EE]'
              }`}
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
                  pvePlayerWonMatch
                    ? 'bg-amber-100 text-amber-700 ring-1 ring-amber-300'
                    : 'bg-stone-200/70 text-stone-600'
                }`}
              >
                {pvePlayerWonMatch ? <Crown className="h-5 w-5" /> : <Trophy className="h-5 w-5" />}
              </div>

              <h3 className="text-base font-black text-stone-800 uppercase">
                {pvePlayerWonMatch ? 'Thắng chung cuộc BO3!' : 'Máy AI thắng trận BO3'}
              </h3>

              <div className="font-mono text-lg font-black text-amber-700">
                Tỉ số: {pveMyScore} – {pveAiScore}
              </div>

              {pvePlayerWonMatch && (
                <div className="w-full">
                  {isSubmittingPveXp ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Đang cộng thưởng XP vào hồ sơ...</span>
                    </span>
                  ) : pveLastXpEarned !== null ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-400 bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-800">
                      <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                      <span>
                        +{pveLastXpEarned} XP {pveLeveledUp ? '• Lên Cấp Level mới!' : 'đã cộng vào Hồ sơ!'}
                      </span>
                    </div>
                  ) : !isLoggedIn ? (
                    <span className="text-[11px] text-stone-500">
                      Đăng nhập Google để nhận +{difficulty === 'hard' ? 40 : 20} XP cho mỗi trận thắng BO3!
                    </span>
                  ) : null}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onRestartPveMatch}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#DFD6C7] bg-[#F5EFE6] px-4 py-2 text-xs font-extrabold text-stone-800 transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{pveStage === 'finished' ? 'Đấu trận BO3 mới' : 'Ván BO3 mới (Oẳn tù tì lại)'}</span>
          </button>
        </div>

        {/* Thẻ Rank Caro & Hướng dẫn luật BO3 */}
        {isLoggedIn && myProfile ? (
          <RubikRankProgressCard
            wins={myProfile.caroWins}
            title="Rank Cờ Caro Online của bạn"
            unitLabel="trận thắng Caro"
            compact
          />
        ) : (
          <div className="flex flex-col gap-2.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-xs">
            <span className="text-xs font-extrabold text-stone-800">
              Đăng nhập lưu XP &amp; Mở khóa Đấu Online 1v1
            </span>
            <p className="text-xs leading-relaxed text-stone-600">
              Đăng nhập Google để nhận thưởng <strong>+20 XP / +40 XP</strong> khi thắng Máy và tích lũy trận thắng thăng hạng Rank Cờ Caro!
            </p>
            <button
              type="button"
              disabled={!isConfigured}
              onClick={onSignInGoogle}
              className="flex min-h-[38px] items-center justify-center rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700 disabled:opacity-50"
            >
              Đăng nhập Google ngay
            </button>
          </div>
        )}

        <div className="rounded-2xl border border-[#E6DFD3] bg-[#FAF6EE] p-3.5 text-xs leading-relaxed text-stone-600">
          <div className="mb-1 font-extrabold text-stone-800">Luật thi đấu Cờ Caro BO3:</div>
          <ul className="list-disc space-y-1 pl-4 text-[11px]">
            <li>
              <strong>Oẳn tù tì đầu trận:</strong> Người thắng cầm bút cam đánh <strong className="text-amber-700">X</strong> đi trước ở Ván 1.
            </li>
            <li>
              <strong>Đủ 5 quân liên tiếp:</strong> Ngang, dọc hoặc chéo là thắng ngay ván đó.
            </li>
            <li>
              <strong>Chạm 2 thắng chung cuộc:</strong> Người thua ván trước được ưu tiên đi trước (<strong className="text-amber-700">X</strong>) ở ván sau.
            </li>
          </ul>
        </div>
      </div>
    )
  }

  // ==================== CHẾ ĐỘ 2: ĐẤU ONLINE 1v1 REALTIME ====================
  if (!isLoggedIn) {
    return (
      <div className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-amber-800 uppercase">
          <Swords className="h-4 w-4 text-amber-600" />
          <span>Đấu Trường Cờ Caro Online 1v1</span>
        </div>

        <p className="text-xs leading-relaxed text-stone-600">
          Đăng nhập bằng tài khoản Google để ghép trận Cờ Caro BO3 thời gian thực hoặc tạo mã phòng 6 ký tự thi đấu với bạn bè, tích lũy trận thắng <code>caro_wins</code> và thăng bậc Rank!
        </p>

        <button
          type="button"
          disabled={!isConfigured}
          onClick={onSignInGoogle}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.98] disabled:opacity-50"
        >
          <span>Đăng nhập Google để Đấu 1v1</span>
        </button>

        <div className="flex flex-col gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] p-3">
          <span className="text-[11px] font-bold text-stone-700">5 Cấp bậc Rank Cờ Caro:</span>
          <div className="grid grid-cols-1 gap-1 text-[11px]">
            {RUBIK_RANK_TIERS.map((t) => (
              <div key={t.id} className="flex items-center justify-between">
                <span
                  className={`rounded-full border px-2 py-0.5 font-bold ${t.badgeBgClass} ${t.badgeTextClass} ${t.badgeBorderClass}`}
                >
                  {t.name}
                </span>
                <span className="font-mono text-stone-600">
                  {t.nextMinWins !== null ? `${t.minWins} – ${t.nextMinWins - 1} thắng` : '40+ thắng'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // SẢNH GHÉP TRẬN ONLINE (LOBBY)
  if (onlineStage === 'lobby') {
    return (
      <div className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-xs">
        <RubikRankProgressCard
          wins={myProfile?.caroWins ?? 0}
          title="Rank Cờ Caro Online của bạn"
          unitLabel="trận thắng Caro"
          compact
        />

        {onlineError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{onlineError}</span>
          </div>
        )}

        <button
          type="button"
          disabled={isOnlineBusy}
          onClick={onQuickMatch}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.98] disabled:opacity-50"
        >
          {isOnlineBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Swords className="h-4 w-4" />
          )}
          <span>Tìm trận nhanh (15×15 • BO3)</span>
        </button>

        <div className="flex flex-col gap-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
              <Users className="h-3.5 w-3.5 text-teal-600" />
              <span>Phòng riêng cùng bạn bè</span>
            </span>
            <button
              type="button"
              disabled={isOnlineBusy}
              onClick={onCreatePrivateRoom}
              className="inline-flex items-center gap-1 rounded-lg border border-teal-500/50 bg-teal-600 px-2.5 py-1 text-xs font-bold text-white shadow-2xs transition hover:bg-teal-700 disabled:opacity-50"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Tạo phòng</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (roomCodeInput.trim().length === 6) {
                onJoinPrivateRoom(roomCodeInput)
              }
            }}
            className="flex items-center gap-1.5"
          >
            <div className="relative flex-1">
              <KeyRound className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                maxLength={6}
                value={roomCodeInput}
                onChange={(e) =>
                  setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }
                placeholder="Nhập mã 6 ký tự..."
                className="min-h-[38px] w-full rounded-lg border border-[#DFD6C7] bg-white pr-2.5 pl-8 font-mono text-xs font-bold tracking-widest text-stone-800 uppercase placeholder:font-sans placeholder:tracking-normal placeholder:font-normal placeholder:text-stone-400 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isOnlineBusy || roomCodeInput.trim().length !== 6}
              className="flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg border border-[#DFD6C7] bg-white px-3 py-1.5 text-xs font-extrabold text-stone-800 transition hover:border-amber-500 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <DoorOpen className="h-3.5 w-3.5 text-amber-600" />
              <span>Vào phòng</span>
            </button>
          </form>
        </div>
      </div>
    )
  }

  // ĐANG CHỜ ĐỐI THỦ VÀO PHÒNG (WAITING)
  if (onlineStage === 'waiting' && onlineMatch) {
    return (
      <div className="flex min-w-0 flex-col items-center gap-3.5 rounded-2xl border border-amber-300 bg-[#FFFDF9] p-5 text-center shadow-xs">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>

        <div className="space-y-1">
          <h3 className="text-sm font-black text-stone-800 sm:text-base">
            {onlineMatch.isPrivate
              ? 'Phòng riêng Cờ Caro đã sẵn sàng!'
              : 'Đang tìm kỳ thủ trực tuyến...'}
          </h3>
          <p className="text-xs text-stone-600">
            {onlineMatch.isPrivate
              ? 'Gửi mã phòng 6 ký tự bên dưới cho bạn bè để bắt đầu Oẳn tù tì & đấu BO3:'
              : 'Ngay khi có người chơi thứ 2 vào phòng, màn hình Oẳn tù tì sẽ tự động mở ra.'}
          </p>
        </div>

        {onlineMatch.isPrivate && onlineMatch.roomCode && (
          <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#DFD6C7] bg-[#FAF6EE] px-4 py-2.5">
            <div className="text-left">
              <div className="text-[10px] font-bold text-stone-500 uppercase">Mã phòng 6 ký tự</div>
              <div className="font-mono text-2xl font-black tracking-[0.22em] text-amber-700">
                {onlineMatch.roomCode}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#DFD6C7] bg-white px-3 py-1.5 text-xs font-bold text-stone-700 shadow-2xs transition hover:border-amber-400 hover:text-amber-700"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3.5 w-3.5 text-teal-600" />
                  <span className="text-teal-700">Đã chép</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-amber-600" />
                  <span>Sao chép</span>
                </>
              )}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onCancelWaiting}
          className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] px-4 py-2 text-xs font-bold text-stone-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
        >
          <XCircle className="h-4 w-4" />
          <span>Hủy phòng chờ</span>
        </button>
      </div>
    )
  }

  // ĐANG ĐẤU ONLINE HOẶC KẾT THÚC TRẬN ONLINE
  if ((onlineStage === 'rps' || onlineStage === 'playing' || onlineStage === 'finished') && onlineMatch) {
    const myId = myProfile?.id ?? ''
    const amP1 = onlineMatch.player1Id === myId
    const oppId = amP1 ? onlineMatch.player2Id : onlineMatch.player1Id
    const myScore = amP1 ? onlineMatch.player1Score : onlineMatch.player2Score
    const oppScore = amP1 ? onlineMatch.player2Score : onlineMatch.player1Score
    const didIWin = Boolean(myId && onlineMatch.winnerId === myId)
    const oppName = opponentProfile?.displayName ?? 'Kỳ thủ đối phương'

    if (onlineStage === 'finished') {
      return (
        <div className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-sm">
          <div
            className={`flex flex-col items-center gap-1.5 rounded-2xl border px-4 py-4 text-center ${
              didIWin
                ? 'border-amber-400 bg-gradient-to-br from-amber-50 via-[#FFFDF9] to-teal-50'
                : 'border-[#E6DFD3] bg-[#FAF6EE]'
            }`}
          >
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                didIWin
                  ? 'bg-amber-100 text-amber-700 ring-1 ring-amber-300'
                  : 'bg-stone-200/70 text-stone-600'
              }`}
            >
              {didIWin ? <Crown className="h-6 w-6" /> : <Trophy className="h-5 w-5" />}
            </div>

            <h3
              className={`text-lg font-black uppercase ${
                didIWin ? 'text-amber-800' : 'text-stone-800'
              }`}
            >
              {didIWin ? 'Chiến thắng trận BO3!' : 'Kết thúc trận đấu'}
            </h3>

            <div className="font-mono text-xl font-black text-stone-800">
              Tỉ số: {myScore} – {oppScore}
            </div>

            <p className="text-xs text-stone-600">
              {onlineMatch.isTimeoutWin
                ? didIWin
                  ? `Đối thủ (${oppName}) quá hạn 60 giây — bạn được xử thắng (+1 trận thắng Caro)!`
                  : 'Đã hết thời gian 60 giây chờ lượt đi của bạn.'
                : didIWin
                  ? `Chúc mừng bạn vượt qua ${oppName} và nhận +1 trận thắng tích lũy Rank Caro!`
                  : `${oppName} đã chạm mốc 2 ván thắng trước. Thử sức lại ngay nhé!`}
            </p>

            {oppId && (
              <div className="mt-1.5 flex items-center justify-center gap-2 rounded-xl border border-[#E6DFD3] bg-white/80 px-3 py-2">
                <span className="max-w-[130px] truncate text-xs font-bold text-stone-700">
                  {oppName}
                </span>
                <FriendActionButton targetUserId={oppId} compact />
              </div>
            )}
          </div>

          <RubikRankProgressCard
            wins={myProfile?.caroWins ?? 0}
            title="Tiến độ Rank Cờ Caro mới"
            unitLabel="trận thắng Caro"
            compact
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onBackToLobby}
              className="flex min-h-[40px] items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] px-3 py-2 text-xs font-bold text-stone-700 transition hover:bg-[#EAE1D3]"
            >
              Về sảnh chờ
            </button>
            <button
              type="button"
              onClick={onQuickMatch}
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700"
            >
              <Swords className="h-3.5 w-3.5" />
              <span>Tìm trận mới</span>
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 uppercase">
            <Swords className="h-4 w-4 text-amber-600" />
            <span>Trận Đấu BO3 • Ván {onlineMatch.roundNumber}/3</span>
          </span>
          {onlineMatch.isPrivate && onlineMatch.roomCode && (
            <span className="rounded-md bg-[#F5EFE6] px-2 py-0.5 font-mono text-[11px] font-bold text-stone-600">
              Phòng {onlineMatch.roomCode}
            </span>
          )}
        </div>

        {onlineError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{onlineError}</span>
          </div>
        )}

        <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] p-3 text-xs leading-relaxed text-stone-600">
          <div className="font-bold text-stone-800">Thể thức Online 1v1 trực tiếp:</div>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px]">
            <li>Mỗi lượt đi có tối đa <strong>60 giây</strong> suy nghĩ.</li>
            <li>Đủ <strong>5 quân liên tiếp</strong> thắng 1 ván; người thua ván trước được đi trước (<strong>X</strong>) ở ván kế tiếp.</li>
            <li>Ai chạm <strong>2 ván thắng</strong> trước sẽ thắng chung cuộc và tăng <code>caro_wins</code>!</li>
          </ul>
        </div>
      </div>
    )
  }

  return null
}
