import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Crown,
  DoorOpen,
  Footprints,
  KeyRound,
  Loader2,
  PlusCircle,
  Swords,
  Timer,
  Trophy,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { FriendActionButton } from '../../../components/FriendActionButton'
import { RubikRankPill, RubikRankProgressCard } from '../../../components/RubikRankBadge'
import { formatTimerMs } from '../../../lib/cube'
import type { CubeSize } from '../../../lib/cube'
import type { RubikOnlineMatch } from '../../../lib/matchmaking'
import { RUBIK_RANK_TIERS } from '../../../lib/rank'
import type { PlayerProfile } from '../../../lib/supabase'

export type OnlineArenaStage = 'lobby' | 'waiting' | 'countdown' | 'playing' | 'finished'

const CUBE_SIZES: CubeSize[] = [2, 3, 4]

function formatCountdownMmSs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function AvatarBox({
  name,
  avatarUrl,
  sizeCls = 'h-9 w-9',
}: {
  name: string
  avatarUrl: string | null
  sizeCls?: string
}) {
  const initial = (name || 'U').trim().charAt(0).toUpperCase()
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${sizeCls} shrink-0 rounded-xl object-cover ring-1 ring-[#E6DFD3]`}
      />
    )
  }
  return (
    <div
      className={`flex ${sizeCls} shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-teal-600 text-xs font-black text-white`}
    >
      {initial}
    </div>
  )
}

/**
 * Thanh trạng thái Đối thủ đặt ngay phía trên sân khấu 3D khi đang thi đấu 1v1
 */
export function OpponentStatusBar({
  opponentProfile,
  opponentTimeMs,
  opponentMoves,
  timeoutRemainingMs,
  stage,
}: {
  opponentProfile: PlayerProfile | null
  opponentTimeMs: number | null
  opponentMoves: number | null
  timeoutRemainingMs: number | null
  stage: OnlineArenaStage
}) {
  if (stage !== 'countdown' && stage !== 'playing' && stage !== 'finished') {
    return null
  }

  const oppName = opponentProfile?.displayName ?? 'Đối thủ trực tuyến'
  const oppWins = opponentProfile?.rubikWins ?? 0

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#DFD6C7] bg-[#FFFDF9] px-3.5 py-2.5 shadow-xs">
      <div className="flex min-w-0 items-center gap-2.5">
        <AvatarBox name={oppName} avatarUrl={opponentProfile?.avatarUrl ?? null} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-stone-500 uppercase">Đối thủ:</span>
            <span className="truncate text-xs font-black text-stone-800 sm:text-sm">
              {oppName}
            </span>
            <RubikRankPill wins={oppWins} size="xs" />
          </div>
          <div className="text-[11px] text-stone-500">
            Level {opponentProfile?.level ?? 1} • {oppWins} trận thắng
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {timeoutRemainingMs !== null && stage === 'playing' && (
          <div className="flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-extrabold text-rose-800">
            <Clock className="h-3.5 w-3.5 animate-pulse text-rose-600" />
            <span>Hạn giải: {formatCountdownMmSs(timeoutRemainingMs)}</span>
          </div>
        )}

        {stage === 'countdown' ? (
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
            Chuẩn bị xuất phát...
          </span>
        ) : opponentTimeMs !== null ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400 bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-800">
            <UserCheck className="h-3.5 w-3.5 text-teal-600" />
            <span>
              Đã hoàn thành: <strong className="font-mono">{formatTimerMs(opponentTimeMs)}</strong>
              {opponentMoves !== null ? ` (${opponentMoves} bước)` : ''}
            </span>
          </span>
        ) : stage === 'finished' ? (
          <span className="rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
            Hết giờ (Chưa hoàn thành)
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
            <span>Đang giải...</span>
          </span>
        )}
      </div>
    </div>
  )
}

interface OnlineArenaPanelProps {
  isLoggedIn: boolean
  isConfigured: boolean
  onSignInGoogle: () => void
  myProfile: PlayerProfile | null
  opponentProfile: PlayerProfile | null
  cubeSize: CubeSize
  onSelectCubeSize: (sz: CubeSize) => void
  stage: OnlineArenaStage
  match: RubikOnlineMatch | null
  countdownSec: number
  elapsedMs: number
  myMoveCount: number
  mySolvedWaitingOpponent: boolean
  timeoutRemainingMs: number | null
  isBusyAction: boolean
  errorMsg: string | null
  onQuickMatch: () => void
  onCreatePrivateRoom: () => void
  onJoinPrivateRoom: (code: string) => void
  onCancelWaiting: () => void
  onBackToLobby: () => void
}

export function OnlineArenaPanel({
  isLoggedIn,
  isConfigured,
  onSignInGoogle,
  myProfile,
  opponentProfile,
  cubeSize,
  onSelectCubeSize,
  stage,
  match,
  countdownSec,
  elapsedMs,
  myMoveCount,
  mySolvedWaitingOpponent,
  timeoutRemainingMs,
  isBusyAction,
  errorMsg,
  onQuickMatch,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
  onCancelWaiting,
  onBackToLobby,
}: OnlineArenaPanelProps) {
  const [roomCodeInput, setRoomCodeInput] = useState('')
  const [copiedCode, setCopiedCode] = useState(false)

  const handleCopyRoomCode = () => {
    if (!match?.roomCode) return
    void navigator.clipboard.writeText(match.roomCode).then(() => {
      setCopiedCode(true)
      window.setTimeout(() => setCopiedCode(false), 2000)
    })
  }

  // Yêu cầu đăng nhập Google để tham gia Đấu Online 1v1
  if (!isLoggedIn) {
    return (
      <div className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-amber-800 uppercase">
          <Swords className="h-4 w-4 text-amber-600" />
          <span>Đấu trường Rubik Online 1v1</span>
        </div>

        <p className="text-xs leading-relaxed text-stone-600">
          Đăng nhập bằng tài khoản Google để ghép trận thời gian thực cùng đối thủ hoặc tạo mã phòng riêng thi đấu cùng bạn bè, tích lũy trận thắng và thăng bậc Rank!
        </p>

        <button
          type="button"
          disabled={!isConfigured}
          onClick={onSignInGoogle}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.98] disabled:opacity-50"
        >
          <span>Đăng nhập Google để Đấu 1v1</span>
        </button>

        {/* Bảng mốc Rank giới thiệu */}
        <div className="flex flex-col gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] p-3">
          <span className="text-[11px] font-bold text-stone-700">
            5 Cấp bậc Rank Đấu Online:
          </span>
          <div className="grid grid-cols-1 gap-1 text-[11px]">
            {RUBIK_RANK_TIERS.map((t) => (
              <div key={t.id} className="flex items-center justify-between">
                <span
                  className={`rounded-full border px-2 py-0.5 font-bold ${t.badgeBgClass} ${t.badgeTextClass} ${t.badgeBorderClass}`}
                >
                  {t.name}
                </span>
                <span className="font-mono text-stone-600">
                  {t.nextMinWins !== null ? `${t.minWins} – ${t.nextMinWins - 1} trận thắng` : '40+ trận thắng'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // SẢNH CHỜ GHÉP TRẬN (LOBBY)
  if (stage === 'lobby') {
    return (
      <div className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-3.5 shadow-xs">
        <RubikRankProgressCard
          wins={myProfile?.rubikWins ?? 0}
          title="Rank Rubik Online của bạn"
          compact
        />

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Chọn loại khối thi đấu */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-stone-700">
            Chọn thể thức khối thi đấu:
          </span>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] p-1">
            {CUBE_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                disabled={isBusyAction}
                onClick={() => onSelectCubeSize(sz)}
                className={`min-h-[36px] rounded-lg py-1.5 text-xs font-extrabold transition ${
                  cubeSize === sz
                    ? 'bg-white text-amber-800 shadow-2xs ring-1 ring-amber-500/40'
                    : 'text-stone-600 hover:text-stone-800'
                }`}
              >
                Khối {sz}×{sz}
              </button>
            ))}
          </div>
        </div>

        {/* Cách 1: Tìm trận nhanh */}
        <button
          type="button"
          disabled={isBusyAction}
          onClick={onQuickMatch}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.98] disabled:opacity-50"
        >
          {isBusyAction ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Swords className="h-4 w-4" />
          )}
          <span>Tìm trận nhanh ({cubeSize}×{cubeSize})</span>
        </button>

        {/* Cách 2: Tạo phòng riêng / Nhập mã phòng 6 ký tự */}
        <div className="flex flex-col gap-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
              <Users className="h-3.5 w-3.5 text-teal-600" />
              <span>Đấu riêng cùng bạn bè</span>
            </span>
            <button
              type="button"
              disabled={isBusyAction}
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
              disabled={isBusyAction || roomCodeInput.trim().length !== 6}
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
  if (stage === 'waiting' && match) {
    const cubeTypeDisplay = match.cubeType.replace('x', '×')
    return (
      <div className="flex min-w-0 flex-col items-center gap-3.5 rounded-2xl border border-amber-300 bg-[#FFFDF9] p-5 text-center shadow-xs">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>

        <div className="space-y-1">
          <h3 className="text-sm font-black text-stone-800 sm:text-base">
            {match.isPrivate
              ? `Phòng riêng khối ${cubeTypeDisplay} đã sẵn sàng!`
              : `Đang tìm đối thủ khối ${cubeTypeDisplay}...`}
          </h3>
          <p className="text-xs text-stone-600">
            {match.isPrivate
              ? 'Gửi mã phòng 6 ký tự bên dưới cho bạn bè để bắt đầu đếm ngược thi đấu:'
              : 'Hệ thống sẽ tự động đếm ngược 3 - 2 - 1 ngay khi có người chơi thứ 2 ghép vào phòng.'}
          </p>
        </div>

        {match.isPrivate && match.roomCode && (
          <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#DFD6C7] bg-[#FAF6EE] px-4 py-2.5">
            <div className="text-left">
              <div className="text-[10px] font-bold text-stone-500 uppercase">Mã phòng 6 ký tự</div>
              <div className="font-mono text-2xl font-black tracking-[0.22em] text-amber-700">
                {match.roomCode}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyRoomCode}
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

  // ĐẾM NGƯỢC 3 - 2 - 1 & ĐANG THI ĐẤU (COUNTDOWN / PLAYING)
  if ((stage === 'countdown' || stage === 'playing') && match) {
    const cubeTypeDisplay = match.cubeType.replace('x', '×')
    return (
      <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 uppercase">
            <Swords className="h-4 w-4 text-amber-600" />
            <span>Trận đấu 1v1 • {cubeTypeDisplay}</span>
          </span>
          {match.isPrivate && match.roomCode && (
            <span className="rounded-md bg-[#F5EFE6] px-2 py-0.5 font-mono text-[11px] font-bold text-stone-600">
              Phòng {match.roomCode}
            </span>
          )}
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E6DFD3] bg-[#FAF6EE] px-4 py-4 text-center">
          {stage === 'countdown' ? (
            <>
              <span className="text-xs font-bold text-stone-600">
                Đã ghép đủ 2 người chơi! Xuất phát sau:
              </span>
              <div className="mt-1 font-mono text-5xl font-black text-amber-600">
                {countdownSec}
              </div>
              <span className="mt-1 text-[11px] text-stone-500">
                Cả 2 người chơi nhận cùng một chuỗi Scramble công bằng 100%
              </span>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-500 uppercase">
                <Timer className="h-3.5 w-3.5 text-teal-600" />
                <span>Thời gian của bạn</span>
              </div>
              <div
                className={`mt-1 font-mono text-4xl font-black tracking-wider sm:text-5xl ${
                  mySolvedWaitingOpponent ? 'text-teal-700' : 'text-stone-900'
                }`}
              >
                {formatTimerMs(elapsedMs)}
              </div>
              <div className="mt-1 text-xs font-semibold text-stone-600">
                Số bước đã xoay: <strong className="text-stone-800">{myMoveCount}</strong> bước
              </div>
            </>
          )}
        </div>

        {/* Đồng hồ đếm ngược luật treo giải 3 phút (03:00) */}
        {stage === 'playing' && timeoutRemainingMs !== null && (
          <div
            className={`flex flex-col gap-1 rounded-xl border p-3 text-xs ${
              mySolvedWaitingOpponent
                ? 'border-teal-300 bg-teal-50 text-teal-900'
                : 'border-rose-300 bg-rose-50 text-rose-900'
            }`}
          >
            <div className="flex items-center justify-between font-extrabold">
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  {mySolvedWaitingOpponent
                    ? 'Đang chờ đối thủ giải nốt...'
                    : 'Đối thủ đã về đích trước!'}
                </span>
              </span>
              <span className="rounded-md bg-white px-2 py-0.5 font-mono text-sm font-black text-rose-700 shadow-2xs">
                {formatCountdownMmSs(timeoutRemainingMs)}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed opacity-90">
              {mySolvedWaitingOpponent
                ? 'Nếu hết 03:00 mà đối thủ vẫn chưa hoàn thành, hệ thống tự động xử thắng cho bạn.'
                : 'Hãy giải hoàn thành khối Rubik trước khi đồng hồ 03:00 về 00:00 để so sánh thời gian!'}
            </p>
          </div>
        )}

        <div className="rounded-xl border border-[#E6DFD3] bg-white px-3 py-2 font-mono text-[11px] leading-relaxed text-stone-700">
          <span className="mr-1.5 font-sans text-[10px] font-extrabold text-amber-700 uppercase">
            Scramble chung:
          </span>
          {match.scramble}
        </div>
      </div>
    )
  }

  // BẢNG KẾT QUẢ CUỐI TRẬN (FINISHED)
  if (stage === 'finished' && match) {
    const myId = myProfile?.id ?? ''
    const amIPlayer1 = match.player1Id === myId
    const oppId = amIPlayer1 ? match.player2Id : match.player1Id
    const myTime = amIPlayer1 ? match.player1TimeMs : match.player2TimeMs
    const oppTime = amIPlayer1 ? match.player2TimeMs : match.player1TimeMs
    const myMoves = amIPlayer1 ? match.player1Moves : match.player2Moves
    const oppMoves = amIPlayer1 ? match.player2Moves : match.player1Moves

    const didIWin = Boolean(myId && match.winnerId === myId)
    const isTie = !match.winnerId && myTime !== null && oppTime !== null && myTime === oppTime

    const myName = myProfile?.displayName ?? 'Bạn'
    const oppName = opponentProfile?.displayName ?? 'Đối thủ'

    return (
      <div className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 shadow-sm">
        {/* Tiêu đề Thắng / Thua */}
        <div
          className={`flex flex-col items-center gap-1 rounded-2xl border px-4 py-4 text-center ${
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
            className={`mt-1 text-lg font-black uppercase ${
              didIWin ? 'text-amber-800' : 'text-stone-800'
            }`}
          >
            {didIWin ? 'Chiến thắng tuyệt vời!' : isTie ? 'Hòa kịch tính!' : 'Hoàn thành trận đấu'}
          </h3>

          <p className="text-xs text-stone-600">
            {match.isTimeoutWin
              ? didIWin
                ? 'Đối thủ quá hạn 3 phút chưa giải xong — bạn được xử thắng (+1 trận thắng)!'
                : 'Đã hết hạn 3 phút chờ sau khi đối thủ hoàn thành.'
              : didIWin
                ? 'Bạn có thời gian giải ngắn hơn và giành +1 trận thắng tích lũy!'
                : 'Đối thủ có thời gian giải nhanh hơn ở ván này. Cùng phục thù nhé!'}
          </p>
        </div>

        {/* Bảng đối chiếu trực tiếp 2 người chơi */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Cột Bạn */}
          <div
            className={`flex flex-col gap-2 rounded-xl border p-3 ${
              didIWin ? 'border-amber-400 bg-amber-50/50' : 'border-[#E6DFD3] bg-[#FAF6EE]'
            }`}
          >
            <div className="flex items-center gap-2">
              <AvatarBox
                name={myName}
                avatarUrl={myProfile?.avatarUrl ?? null}
                sizeCls="h-8 w-8"
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-black text-stone-800">{myName}</div>
                <RubikRankPill wins={myProfile?.rubikWins ?? 0} size="xs" />
              </div>
            </div>

            <div className="border-t border-[#E6DFD3] pt-2">
              <div className="font-mono text-base font-black text-teal-700">
                {myTime !== null ? formatTimerMs(myTime) : 'Hết giờ'}
              </div>
              <div className="flex items-center gap-1 text-[11px] text-stone-500">
                <Footprints className="h-3 w-3" />
                <span>{myMoves !== null ? `${myMoves} bước` : '—'}</span>
              </div>
            </div>
          </div>

          {/* Cột Đối thủ */}
          <div
            className={`flex flex-col gap-2 rounded-xl border p-3 ${
              !didIWin && !isTie
                ? 'border-amber-400 bg-amber-50/50'
                : 'border-[#E6DFD3] bg-[#FAF6EE]'
            }`}
          >
            <div className="flex items-center gap-2">
              <AvatarBox
                name={oppName}
                avatarUrl={opponentProfile?.avatarUrl ?? null}
                sizeCls="h-8 w-8"
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-black text-stone-800">{oppName}</div>
                <RubikRankPill wins={opponentProfile?.rubikWins ?? 0} size="xs" />
              </div>
            </div>

            <div className="border-t border-[#E6DFD3] pt-2">
              <div className="font-mono text-base font-black text-stone-800">
                {oppTime !== null ? formatTimerMs(oppTime) : 'Hết giờ'}
              </div>
              <div className="flex items-center gap-1 text-[11px] text-stone-500">
                <Footprints className="h-3 w-3" />
                <span>{oppMoves !== null ? `${oppMoves} bước` : '—'}</span>
              </div>
              {oppId && (
                <div className="mt-2 border-t border-[#E6DFD3] pt-2">
                  <FriendActionButton targetUserId={oppId} compact />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tiến độ Rank tích lũy mới nhất */}
        <RubikRankProgressCard
          wins={myProfile?.rubikWins ?? 0}
          title="Tiến độ Rank tích lũy mới"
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

  return null
}
