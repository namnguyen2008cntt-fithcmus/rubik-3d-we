import {
  ArrowLeft,
  Box,
  Grid3X3,
  Loader2,
  MessageCircle,
  Send,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../contexts/useAuth'
import { useSocial } from '../contexts/useSocial'
import type { InviteGameType } from '../lib/social'

const QUICK_EMOJIS = ['👋', '🔥', '😂', '👍', '🎮', '🏆'] as const

function formatChatTime(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

function ChatAvatar({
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

export function FriendChatWidget() {
  const { user } = useAuth()
  const {
    friends,
    isChatWidgetOpen,
    activeChatFriendId,
    toggleChatWidget,
    closeChatWidget,
    selectChatFriend,
    directMessagesByFriend,
    unreadCountByFriend,
    totalUnreadDmCount,
    sendDirectMessage,
    inviteFriendToGame,
    openFriendsDrawer,
  } = useSocial()

  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [invitingGame, setInvitingGame] = useState<InviteGameType | null>(null)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)

  const selectedFriend = useMemo(() => {
    if (!activeChatFriendId) return null
    return friends.find((f) => f.otherUserId === activeChatFriendId) ?? null
  }, [activeChatFriendId, friends])

  const activeThreadMessages = useMemo(() => {
    if (!activeChatFriendId) return []
    return directMessagesByFriend[activeChatFriendId] ?? []
  }, [activeChatFriendId, directMessagesByFriend])

  useEffect(() => {
    if (!isChatWidgetOpen || !activeChatFriendId) return
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeChatFriendId, activeThreadMessages.length, isChatWidgetOpen])

  if (!user) {
    return null
  }

  const handleSend = async (textOverride?: string) => {
    if (!activeChatFriendId || isSending) return
    const text = (textOverride ?? draft).trim().slice(0, 500)
    if (!text) return
    if (textOverride === undefined) {
      setDraft('')
    }
    setIsSending(true)
    try {
      await sendDirectMessage(activeChatFriendId, text)
    } finally {
      setIsSending(false)
    }
  }

  const handleQuickInvite = async (gameType: InviteGameType) => {
    if (!activeChatFriendId || invitingGame) return
    setInvitingGame(gameType)
    try {
      const res = await inviteFriendToGame(activeChatFriendId, gameType)
      if (res.ok) {
        const gameLabel = gameType === 'caro' ? 'Cờ Caro 1v1' : 'Rubik 3D 1v1'
        await sendDirectMessage(
          activeChatFriendId,
          `🎮 Mình vừa tạo phòng mời bạn đấu ${gameLabel} — bấm Tham gia ngay nhé!`,
        )
      }
    } finally {
      setInvitingGame(null)
    }
  }

  return (
    <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-2.5">
      {/* Cửa sổ Chat Bạn Bè kiểu Messenger gọn gàng */}
      {isChatWidgetOpen && (
        <div className="flex h-[460px] max-h-[calc(100dvh-96px)] w-[calc(100vw-32px)] max-w-[600px] overflow-hidden rounded-3xl border border-[#DFD6C7] bg-[#FFFDF9] text-stone-800 shadow-2xl">
          {/* Cột Trái: Danh sách Bạn bè (ẩn trên điện thoại khi đang mở hội thoại chi tiết) */}
          <div
            className={`flex h-full w-full flex-col border-r border-[#E6DFD3] bg-[#FAF7F2] sm:w-[220px] sm:shrink-0 ${
              selectedFriend ? 'hidden sm:flex' : 'flex'
            }`}
          >
            <div className="flex items-center justify-between border-b border-[#E6DFD3] bg-[#FFFDF9] px-3.5 py-3">
              <span className="flex items-center gap-1.5 text-xs font-black text-stone-800 uppercase">
                <MessageCircle className="h-4 w-4 text-amber-600" />
                <span>Chat Bạn Bè</span>
              </span>
              <button
                type="button"
                onClick={closeChatWidget}
                aria-label="Thu gọn cửa sổ chat"
                className="rounded-lg p-1 text-stone-500 hover:bg-[#F5EFE6] hover:text-stone-800 sm:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {friends.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-2.5 p-4 text-center">
                  <Users className="h-7 w-7 text-stone-400" />
                  <p className="text-xs text-stone-500">
                    Chưa có người bạn nào để trò chuyện.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      closeChatWidget()
                      openFriendsDrawer()
                    }}
                    className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-amber-700"
                  >
                    Kết bạn ngay
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  {friends.map((f) => {
                    const prof = f.otherProfile
                    const fName = prof?.displayName ?? 'Người bạn'
                    const thread = directMessagesByFriend[f.otherUserId] ?? []
                    const lastMsg = thread.length > 0 ? thread[thread.length - 1] : null
                    const unreadCnt = unreadCountByFriend[f.otherUserId] ?? 0
                    const isSelected = activeChatFriendId === f.otherUserId

                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => selectChatFriend(f.otherUserId)}
                        className={`flex w-full items-center gap-2.5 rounded-2xl p-2 text-left transition ${
                          isSelected
                            ? 'bg-amber-100/80 ring-1 ring-amber-400/50'
                            : 'hover:bg-[#EFE8DC]/70'
                        }`}
                      >
                        <ChatAvatar
                          name={fName}
                          avatarUrl={prof?.avatarUrl ?? null}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-xs font-extrabold text-stone-800">
                              {fName}
                            </span>
                            {unreadCnt > 0 && (
                              <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-white">
                                {unreadCnt}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-stone-500">
                            {lastMsg
                              ? `${lastMsg.senderId === user.id ? 'Bạn: ' : ''}${lastMsg.content}`
                              : 'Bắt đầu trò chuyện...'}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Cột Phải: Khung hội thoại chính */}
          <div
            className={`flex h-full min-w-0 flex-1 flex-col bg-[#FFFDF9] ${
              selectedFriend ? 'flex' : 'hidden sm:flex'
            }`}
          >
            {!selectedFriend ? (
              <div className="flex h-full flex-col">
                <div className="flex justify-end border-b border-[#E6DFD3] px-3 py-2.5">
                  <button
                    type="button"
                    onClick={closeChatWidget}
                    aria-label="Đóng cửa sổ chat"
                    className="rounded-lg p-1 text-stone-500 hover:bg-[#F5EFE6] hover:text-stone-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
                  <MessageCircle className="h-8 w-8 text-amber-500/70" />
                  <span className="text-sm font-bold text-stone-700">
                    Chọn một người bạn ở danh sách bên trái
                  </span>
                  <span className="text-xs text-stone-500">
                    Trò chuyện trực tuyến hoặc bấm mời đấu Rubik / Cờ Caro 1v1 ngay trong khung chat!
                  </span>
                </div>
              </div>
            ) : (
              <>
                {/* Thanh tiêu đề hội thoại + 2 nút Mời Rubik 1v1 & Mời Caro 1v1 */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DFD3] bg-[#FAF6EE] px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => selectChatFriend(null)}
                      aria-label="Quay lại danh sách bạn"
                      className="rounded-lg p-1 text-stone-600 hover:bg-[#EFE8DC] sm:hidden"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <ChatAvatar
                      name={selectedFriend.otherProfile?.displayName ?? 'Bạn bè'}
                      avatarUrl={selectedFriend.otherProfile?.avatarUrl ?? null}
                      sizeCls="h-8 w-8"
                    />
                    <span className="max-w-[115px] truncate text-xs font-black text-stone-800 sm:max-w-[130px] sm:text-sm">
                      {selectedFriend.otherProfile?.displayName ?? 'Bạn bè'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={invitingGame !== null}
                      onClick={() => void handleQuickInvite('rubik')}
                      title="Tạo phòng và gửi lời mời đấu Rubik 1v1"
                      className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-amber-600 px-2 py-1 text-[10px] font-extrabold text-white shadow-2xs transition hover:bg-amber-700 disabled:opacity-50"
                    >
                      {invitingGame === 'rubik' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Box className="h-3 w-3" />
                      )}
                      <span>Mời Rubik 1v1</span>
                    </button>

                    <button
                      type="button"
                      disabled={invitingGame !== null}
                      onClick={() => void handleQuickInvite('caro')}
                      title="Tạo phòng và gửi lời mời đấu Cờ Caro 1v1"
                      className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-teal-600 px-2 py-1 text-[10px] font-extrabold text-white shadow-2xs transition hover:bg-teal-700 disabled:opacity-50"
                    >
                      {invitingGame === 'caro' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Grid3X3 className="h-3 w-3" />
                      )}
                      <span>Mời Caro 1v1</span>
                    </button>

                    <button
                      type="button"
                      onClick={closeChatWidget}
                      aria-label="Đóng chat"
                      className="ml-0.5 rounded-lg p-1 text-stone-500 hover:bg-[#EFE8DC] hover:text-stone-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Danh sách bong bóng tin nhắn */}
                <div className="flex-1 space-y-2 overflow-y-auto p-3">
                  {activeThreadMessages.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-center text-xs text-stone-400">
                      Hãy gửi lời chào đầu tiên tới {selectedFriend.otherProfile?.displayName ?? 'bạn bè'}! 👋
                    </div>
                  ) : (
                    activeThreadMessages.map((msg) => {
                      const isMine = msg.senderId === user.id
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed break-words shadow-2xs ${
                              isMine
                                ? 'rounded-br-sm bg-amber-600 font-medium text-white'
                                : 'rounded-bl-sm border border-[#E6DFD3] bg-[#F4EFE6] font-medium text-stone-800'
                            }`}
                          >
                            {msg.content}
                          </div>
                          <span className="mt-0.5 px-1 text-[9px] text-stone-400">
                            {formatChatTime(msg.createdAt)}
                          </span>
                        </div>
                      )
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Thanh biểu tượng cảm xúc nhanh + Ô nhập tin nhắn (500 ký tự, Enter để gửi) */}
                <div className="border-t border-[#E6DFD3] bg-[#FAF6EE] p-2.5">
                  <div className="mb-1.5 flex items-center gap-1">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setDraft((cur) => `${cur}${em}`.slice(0, 500))}
                        className="rounded-lg border border-transparent px-1.5 py-0.5 text-sm transition hover:border-[#DFD6C7] hover:bg-white active:scale-95"
                      >
                        {em}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      void handleSend()
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      maxLength={500}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Nhập tin nhắn (nhấn Enter để gửi)..."
                      className="min-h-[36px] flex-1 rounded-xl border border-[#DFD6C7] bg-white px-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isSending || !draft.trim()}
                      aria-label="Gửi tin nhắn"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white shadow-2xs transition hover:bg-amber-700 active:scale-95 disabled:opacity-45"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Nút nổi Chat Bạn Bè cố định ở góc dưới bên phải toàn trang */}
      <button
        type="button"
        onClick={toggleChatWidget}
        className="relative flex min-h-[46px] items-center gap-2 rounded-full border border-amber-400/80 bg-gradient-to-r from-amber-600 to-teal-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg transition hover:scale-[1.02] active:scale-95 sm:text-sm"
      >
        <MessageCircle className="h-4 w-4 shrink-0" />
        <span>Chat Bạn Bè</span>
        {totalUnreadDmCount > 0 && (
          <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-black text-white ring-2 ring-white">
            {totalUnreadDmCount > 99 ? '99+' : totalUnreadDmCount}
          </span>
        )}
      </button>
    </div>
  )
}
