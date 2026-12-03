import { Bot, Clock, PenTool, Trophy } from 'lucide-react'
import { RubikRankPill } from '../../../components/RubikRankBadge'
import type { CaroMark } from '../../../lib/caro'

interface CaroScoreHeaderProps {
  myName: string
  myAvatarUrl: string | null
  myCaroWins: number
  myScore: number
  myMark: CaroMark
  opponentName: string
  opponentAvatarUrl: string | null
  opponentCaroWins: number | null
  isOpponentAi: boolean
  opponentScore: number
  roundNumber: number
  isMyTurn: boolean
  isMatchActive: boolean
  turnCountdownSec: number | null
}

function PlayerChipAvatar({
  name,
  avatarUrl,
  isAi,
}: {
  name: string
  avatarUrl: string | null
  isAi?: boolean
}) {
  if (isAi) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-2xs">
        <Bot className="h-5 w-5" />
      </div>
    )
  }

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className="h-10 w-10 shrink-0 rounded-2xl object-cover ring-2 ring-[#E6DFD3]"
      />
    )
  }

  const initial = (name || 'U').trim().charAt(0).toUpperCase()
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-teal-600 text-sm font-black text-white shadow-2xs">
      {initial}
    </div>
  )
}

/**
 * Biểu tượng nhỏ phân biệt màu tay áo & màu bút của từng bên:
 * - Quân X: `Tay Cam • Bút X` (tay áo amber-600, bút ngòi cam)
 * - Quân O: `Tay Ngọc • Bút O` (tay áo teal-600, bút ngòi xanh ngọc)
 */
function SleevePenIndicatorBadge({ mark }: { mark: CaroMark }) {
  const isX = mark === 'X'

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold whitespace-nowrap ${
        isX
          ? 'border-amber-300 bg-amber-50 text-amber-800'
          : 'border-teal-300 bg-teal-50 text-teal-800'
      }`}
    >
      {/* Icon SVG thu nhỏ mô phỏng cổ tay áo + ngòi bút */}
      <svg viewBox="0 0 22 14" className="h-3 w-4 shrink-0">
        <rect
          x="1"
          y="3"
          width="8"
          height="8"
          rx="2"
          fill={isX ? '#D97706' : '#0D9488'}
        />
        <rect x="8.5" y="3" width="2.2" height="8" rx="0.8" fill="#FFFDF9" stroke="#CBD5E1" strokeWidth="0.6" />
        <path
          d="M 11.5 7 L 17.5 3.5 L 17.5 10.5 Z"
          fill={isX ? '#F59E0B' : '#2DD4BF'}
          stroke={isX ? '#92400E' : '#115E59'}
          strokeWidth="0.9"
        />
        <circle cx="19.5" cy="7" r="1.4" fill={isX ? '#D97706' : '#0D9488'} />
      </svg>
      <span>{isX ? 'Tay Cam • Bút X' : 'Tay Ngọc • Bút O'}</span>
    </span>
  )
}

export function CaroScoreHeader({
  myName,
  myAvatarUrl,
  myCaroWins,
  myScore,
  myMark,
  opponentName,
  opponentAvatarUrl,
  opponentCaroWins,
  isOpponentAi,
  opponentScore,
  roundNumber,
  isMyTurn,
  isMatchActive,
  turnCountdownSec,
}: CaroScoreHeaderProps) {
  const oppMark: CaroMark = myMark === 'X' ? 'O' : 'X'

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-[#DFD6C7] bg-[#FFFDF9] p-3 shadow-xs sm:p-4">
      <div className="grid grid-cols-12 items-center gap-2">
        {/* Bên Trái: Bạn */}
        <div
          className={`col-span-5 flex min-w-0 items-center gap-2.5 rounded-xl border p-2 transition ${
            isMatchActive && isMyTurn
              ? myMark === 'X'
                ? 'border-amber-400 bg-amber-50/75 shadow-2xs'
                : 'border-teal-400 bg-teal-50/75 shadow-2xs'
              : 'border-transparent bg-[#FAF6EE]/70'
          }`}
        >
          <PlayerChipAvatar name={myName} avatarUrl={myAvatarUrl} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-black text-stone-800 sm:text-sm">
                {myName}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <SleevePenIndicatorBadge mark={myMark} />
              <RubikRankPill wins={myCaroWins} size="xs" />
            </div>
          </div>
        </div>

        {/* Chính Giữa: Tỉ số BO3 & Số thứ tự ván (Ván 1/3, 2/3, 3/3) */}
        <div className="col-span-2 flex flex-col items-center justify-center text-center">
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 uppercase">
            <Trophy className="h-2.5 w-2.5 text-amber-600" />
            <span>Ván {Math.min(3, Math.max(1, roundNumber))}/3</span>
          </span>
          <div className="mt-1 flex items-center gap-1.5 font-mono text-xl font-black text-stone-900 sm:text-2xl">
            <span className={myScore > opponentScore ? 'text-amber-700' : ''}>{myScore}</span>
            <span className="text-sm text-stone-400">:</span>
            <span className={opponentScore > myScore ? 'text-teal-700' : ''}>{opponentScore}</span>
          </div>
          <span className="text-[10px] font-semibold text-stone-500">BO3 chạm 2</span>
        </div>

        {/* Bên Phải: Đối thủ / Máy AI */}
        <div
          className={`col-span-5 flex min-w-0 flex-row-reverse items-center gap-2.5 rounded-xl border p-2 text-right transition ${
            isMatchActive && !isMyTurn
              ? oppMark === 'X'
                ? 'border-amber-400 bg-amber-50/75 shadow-2xs'
                : 'border-teal-400 bg-teal-50/75 shadow-2xs'
              : 'border-transparent bg-[#FAF6EE]/70'
          }`}
        >
          <PlayerChipAvatar
            name={opponentName}
            avatarUrl={opponentAvatarUrl}
            isAi={isOpponentAi}
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-end gap-1.5">
              <span className="truncate text-xs font-black text-stone-800 sm:text-sm">
                {opponentName}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1">
              <SleevePenIndicatorBadge mark={oppMark} />
              {isOpponentAi ? (
                <span className="rounded-full border border-stone-300 bg-stone-100 px-2 py-0.5 text-[10px] font-extrabold text-stone-700">
                  Máy AI
                </span>
              ) : (
                <RubikRankPill wins={opponentCaroWins ?? 0} size="xs" />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Thanh báo lượt cầm bút & đồng hồ 60s mỗi lượt */}
      {isMatchActive && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE8DC] pt-2 text-xs">
          <div className="flex items-center gap-1.5 font-bold">
            <PenTool
              className={`h-3.5 w-3.5 ${
                (isMyTurn ? myMark : oppMark) === 'X' ? 'text-amber-600' : 'text-teal-600'
              }`}
            />
            {isMyTurn ? (
              <span className="text-stone-800">
                Đến lượt bạn:{' '}
                <strong className={myMark === 'X' ? 'text-amber-700' : 'text-teal-700'}>
                  {myMark === 'X' ? 'Tay Cam • Bút X (góc dưới trái)' : 'Tay Ngọc • Bút O (góc trên phải)'}
                </strong>
              </span>
            ) : (
              <span className="text-stone-600">
                Đang chờ <strong className="text-stone-800">{opponentName}</strong>:{' '}
                <strong className={oppMark === 'X' ? 'text-amber-700' : 'text-teal-700'}>
                  {oppMark === 'X' ? 'Tay Cam • Bút X' : 'Tay Ngọc • Bút O'}
                </strong>
                ...
              </span>
            )}
          </div>

          {turnCountdownSec !== null && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 font-mono text-xs font-black ${
                turnCountdownSec <= 12
                  ? 'animate-pulse border-rose-400 bg-rose-50 text-rose-700'
                  : 'border-[#DFD6C7] bg-[#FAF6EE] text-stone-700'
              }`}
            >
              <Clock className="h-3.5 w-3.5 text-amber-600" />
              <span>Lượt: {String(turnCountdownSec).padStart(2, '0')}s</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
