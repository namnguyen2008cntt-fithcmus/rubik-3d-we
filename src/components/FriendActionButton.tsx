import { Check, Clock, Loader2, MessageCircle, UserCheck, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../contexts/useAuth'
import { useSocial } from '../contexts/useSocial'

interface FriendActionButtonProps {
  targetUserId: string | null | undefined
  compact?: boolean
}

/**
 * Nút Kết bạn nhanh hiển thị tại màn hình kết thúc trận 1v1 (Rubik / Cờ Caro) và Trang cá nhân (`/profile/:userId`)
 */
export function FriendActionButton({
  targetUserId,
  compact = false,
}: FriendActionButtonProps) {
  const { user } = useAuth()
  const {
    getRelationWith,
    sendFriendRequest,
    acceptFriendRequest,
    openChatWithFriend,
  } = useSocial()

  const [isBusy, setIsBusy] = useState(false)
  const [feedbackErr, setFeedbackErr] = useState<string | null>(null)

  if (!user || !targetUserId || targetUserId === user.id) {
    return null
  }

  const relation = getRelationWith(targetUserId)
  const sizeCls = compact
    ? 'min-h-[30px] px-2.5 py-1 text-[11px] gap-1 rounded-lg'
    : 'min-h-[36px] px-3.5 py-1.5 text-xs gap-1.5 rounded-xl'

  const handleAddFriend = async () => {
    setIsBusy(true)
    setFeedbackErr(null)
    try {
      const res = await sendFriendRequest(targetUserId)
      if (!res.ok && res.errorMessage) {
        setFeedbackErr(res.errorMessage)
      }
    } finally {
      setIsBusy(false)
    }
  }

  const handleAccept = async (friendshipId: string) => {
    setIsBusy(true)
    try {
      await acceptFriendRequest(friendshipId)
    } finally {
      setIsBusy(false)
    }
  }

  if (relation.status === 'friends') {
    return (
      <div className="inline-flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center border border-teal-300 bg-teal-50 font-extrabold text-teal-800 ${sizeCls}`}
        >
          <UserCheck className="h-3.5 w-3.5 shrink-0 text-teal-600" />
          <span>Bạn bè</span>
        </span>
        <button
          type="button"
          onClick={() => openChatWithFriend(targetUserId)}
          className={`inline-flex items-center border border-amber-300 bg-amber-50 font-extrabold text-amber-800 transition hover:bg-amber-100 active:scale-95 ${sizeCls}`}
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>Nhắn tin</span>
        </button>
      </div>
    )
  }

  if (relation.status === 'outgoing_pending') {
    return (
      <span
        className={`inline-flex items-center border border-[#DFD6C7] bg-[#F5EFE6] font-bold text-stone-600 ${sizeCls}`}
      >
        <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
        <span>Đã gửi lời mời</span>
      </span>
    )
  }

  if (relation.status === 'incoming_pending') {
    return (
      <button
        type="button"
        disabled={isBusy}
        onClick={() => void handleAccept(relation.friendshipId)}
        className={`inline-flex items-center bg-teal-600 font-extrabold text-white shadow-2xs transition hover:bg-teal-700 disabled:opacity-50 ${sizeCls}`}
      >
        {isBusy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Check className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>Đồng ý kết bạn</span>
      </button>
    )
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={isBusy}
        onClick={() => void handleAddFriend()}
        className={`inline-flex items-center border border-amber-400 bg-amber-50 font-extrabold text-amber-900 shadow-2xs transition hover:bg-amber-100 active:scale-95 disabled:opacity-50 ${sizeCls}`}
      >
        {isBusy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
        ) : (
          <UserPlus className="h-3.5 w-3.5 shrink-0 text-amber-600" />
        )}
        <span>Kết bạn</span>
      </button>
      {feedbackErr && (
        <span className="text-[10px] font-medium text-rose-600">{feedbackErr}</span>
      )}
    </div>
  )
}
