import { Box, Grid3X3, Play, Swords, X } from 'lucide-react'
import { useAuth } from '../contexts/useAuth'
import { useSocial } from '../contexts/useSocial'

/**
 * Thẻ thông báo nổi Realtime toàn trang khi nhận lời mời thách đấu `game_invites` từ bạn bè
 */
export function GameInviteBanner() {
  const { user } = useAuth()
  const { incomingInvites, acceptGameInvite, declineGameInvite } = useSocial()

  if (!user || incomingInvites.length === 0) {
    return null
  }

  const activeInvite = incomingInvites[0]
  const senderName = activeInvite.senderProfile?.displayName ?? 'Người bạn'
  const senderAvatar = activeInvite.senderProfile?.avatarUrl ?? null
  const isCaro = activeInvite.gameType === 'caro'
  const gameTitle = isCaro ? 'Cờ Caro 1v1' : 'Rubik 1v1'

  return (
    <div className="pointer-events-none fixed top-20 right-3 left-3 z-50 flex justify-center sm:left-auto sm:right-5 sm:justify-end">
      <div className="pointer-events-auto flex w-full max-w-[400px] flex-col gap-3 rounded-2xl border-2 border-amber-400 bg-[#FFFDF9] p-4 shadow-xl ring-4 ring-amber-500/15">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-3">
            {senderAvatar ? (
              <img
                src={senderAvatar}
                alt={senderName}
                referrerPolicy="no-referrer"
                className="h-11 w-11 shrink-0 rounded-2xl object-cover ring-2 ring-amber-300"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-teal-600 text-sm font-black text-white shadow-xs">
                {senderName.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-700 uppercase">
                <Swords className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>Lời mời thách đấu trực tuyến</span>
              </div>
              <p className="mt-0.5 text-xs leading-snug text-stone-700 sm:text-sm">
                <strong className="font-black text-stone-900">{senderName}</strong> mời bạn đấu{' '}
                <strong className={isCaro ? 'text-teal-700' : 'text-amber-700'}>
                  {gameTitle}
                </strong>
                !
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void declineGameInvite(activeInvite.id)}
            aria-label="Đóng lời mời"
            className="rounded-lg p-1 text-stone-400 transition hover:bg-[#F5EFE6] hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EFE8DC] bg-[#FAF6EE] px-3 py-1.5 text-[11px] text-stone-600">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            {isCaro ? (
              <Grid3X3 className="h-3.5 w-3.5 text-teal-600" />
            ) : (
              <Box className="h-3.5 w-3.5 text-amber-600" />
            )}
            <span>Mã phòng:</span>
            <strong className="font-mono text-stone-800">{activeInvite.roomCode}</strong>
          </span>
          {incomingInvites.length > 1 && (
            <span className="font-bold text-amber-700">
              +{incomingInvites.length - 1} lời mời khác
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void declineGameInvite(activeInvite.id)}
            className="flex min-h-[38px] items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] px-3 py-2 text-xs font-bold text-stone-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
          >
            Từ chối
          </button>

          <button
            type="button"
            onClick={() => void acceptGameInvite(activeInvite)}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700 active:scale-95"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Tham gia ngay</span>
          </button>
        </div>
      </div>
    </div>
  )
}
