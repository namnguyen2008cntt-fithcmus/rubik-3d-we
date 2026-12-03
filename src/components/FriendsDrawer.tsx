import {
  Box,
  Check,
  Clock,
  Grid3X3,
  Loader2,
  MessageCircle,
  Search,
  Sparkles,
  Swords,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/useAuth'
import { useSocial } from '../contexts/useSocial'
import { searchPlayerProfiles } from '../lib/social'
import type { InviteGameType } from '../lib/social'
import type { PlayerProfile } from '../lib/supabase'

type DrawerTab = 'friends' | 'requests' | 'search'

function FriendAvatar({
  name,
  avatarUrl,
}: {
  name: string
  avatarUrl: string | null
}) {
  const initial = (name || 'U').trim().charAt(0).toUpperCase()
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className="h-10 w-10 shrink-0 rounded-2xl object-cover ring-1 ring-[#E6DFD3]"
      />
    )
  }
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-teal-600 text-xs font-black text-white">
      {initial}
    </div>
  )
}

export function FriendsDrawer() {
  const { user } = useAuth()
  const {
    isFriendsDrawerOpen,
    closeFriendsDrawer,
    friends,
    incomingRequests,
    outgoingRequests,
    pendingIncomingCount,
    getRelationWith,
    sendFriendRequest,
    acceptFriendRequest,
    removeFriendship,
    openChatWithFriend,
    inviteFriendToGame,
  } = useSocial()

  const [activeTab, setActiveTab] = useState<DrawerTab>('friends')
  const [invitePickerFriendId, setInvitePickerFriendId] = useState<string | null>(null)
  const [confirmUnfriendId, setConfirmUnfriendId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<PlayerProfile[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)

  if (!user || !isFriendsDrawerOpen) {
    return null
  }

  const handleRunSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!searchQuery.trim()) return
    setIsSearching(true)
    setActionError(null)
    try {
      const rows = await searchPlayerProfiles(searchQuery, user.id)
      setSearchResults(rows)
      setHasSearched(true)
    } finally {
      setIsSearching(false)
    }
  }

  const handleInvite = async (friendId: string, gameType: InviteGameType) => {
    setBusyId(`invite-${friendId}-${gameType}`)
    setActionError(null)
    try {
      const res = await inviteFriendToGame(friendId, gameType)
      if (!res.ok && res.errorMessage) {
        setActionError(res.errorMessage)
      } else {
        setInvitePickerFriendId(null)
      }
    } finally {
      setBusyId(null)
    }
  }

  const handleSendReq = async (targetId: string) => {
    setBusyId(`req-${targetId}`)
    setActionError(null)
    try {
      const res = await sendFriendRequest(targetId)
      if (!res.ok && res.errorMessage) {
        setActionError(res.errorMessage)
      }
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-stone-900/30 backdrop-blur-[2px]">
      <div
        className="flex-1"
        onClick={closeFriendsDrawer}
        aria-hidden="true"
      />

      <aside className="flex h-full w-full max-w-[430px] flex-col border-l border-[#E6DFD3] bg-[#FAF7F2] text-stone-800 shadow-2xl">
        {/* Đầu ngăn kéo Bạn bè */}
        <div className="flex items-center justify-between border-b border-[#E6DFD3] bg-[#FFFDF9] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-stone-800">Bạn Bè &amp; Mời Đấu</h2>
              <p className="text-[11px] text-stone-500">
                {friends.length} người bạn • Trò chuyện &amp; Thách đấu 1v1
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeFriendsDrawer}
            aria-label="Đóng cửa sổ Bạn bè"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] text-stone-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Tab chuyển đổi */}
        <div className="grid grid-cols-3 gap-1 border-b border-[#E6DFD3] bg-[#F4EFE6] p-2">
          <button
            type="button"
            onClick={() => setActiveTab('friends')}
            className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-extrabold transition ${
              activeTab === 'friends'
                ? 'bg-[#FFFDF9] text-amber-800 shadow-2xs ring-1 ring-amber-400/40'
                : 'text-stone-600 hover:text-stone-800'
            }`}
          >
            <span>Bạn bè ({friends.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('requests')}
            className={`relative flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-extrabold transition ${
              activeTab === 'requests'
                ? 'bg-[#FFFDF9] text-amber-800 shadow-2xs ring-1 ring-amber-400/40'
                : 'text-stone-600 hover:text-stone-800'
            }`}
          >
            <span>Lời mời</span>
            {pendingIncomingCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-white">
                {pendingIncomingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('search')}
            className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-extrabold transition ${
              activeTab === 'search'
                ? 'bg-[#FFFDF9] text-teal-800 shadow-2xs ring-1 ring-teal-400/40'
                : 'text-stone-600 hover:text-stone-800'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            <span>Tìm bạn</span>
          </button>
        </div>

        {actionError && (
          <div className="mx-4 mt-3 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
            {actionError}
          </div>
        )}

        {/* Nội dung từng Tab */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* ==================== TAB 1: DANH SÁCH BẠN BÈ ==================== */}
          {activeTab === 'friends' && (
            <div className="flex flex-col gap-3">
              {friends.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] px-5 py-10 text-center shadow-2xs">
                  <Users className="h-9 w-9 text-amber-500/70" />
                  <div className="space-y-1">
                    <div className="text-sm font-black text-stone-800">
                      Danh sách bạn bè đang trống
                    </div>
                    <p className="text-xs text-stone-500">
                      Chuyển sang mục <strong>Tìm bạn</strong> để kết nối và thách đấu Rubik / Cờ Caro thời gian thực!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('search')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white shadow-2xs transition hover:bg-amber-700"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Tìm người chơi ngay</span>
                  </button>
                </div>
              ) : (
                friends.map((f) => {
                  const prof = f.otherProfile
                  const displayName = prof?.displayName ?? 'Người chơi'
                  const isPickingInvite = invitePickerFriendId === f.otherUserId
                  const isConfirmingRemove = confirmUnfriendId === f.id

                  return (
                    <div
                      key={f.id}
                      className="flex flex-col gap-2.5 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-3.5 shadow-2xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={`/profile/${f.otherUserId}`}
                          onClick={closeFriendsDrawer}
                          className="flex min-w-0 items-center gap-2.5 hover:opacity-90"
                        >
                          <FriendAvatar
                            name={displayName}
                            avatarUrl={prof?.avatarUrl ?? null}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-black text-stone-800">
                              {displayName}
                            </div>
                            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                              <Sparkles className="h-3 w-3 text-amber-600" />
                              <span>Level {prof?.level ?? 1}</span>
                            </div>
                          </div>
                        </Link>

                        {/* Nút Hủy kết bạn có xác nhận */}
                        {isConfirmingRemove ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmUnfriendId(null)
                                void removeFriendship(f.id)
                              }}
                              className="rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-extrabold text-white hover:bg-rose-700"
                            >
                              Xác nhận hủy
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmUnfriendId(null)}
                              className="rounded-lg border border-[#E6DFD3] bg-[#F5EFE6] px-2 py-1 text-[10px] font-bold text-stone-600"
                            >
                              Không
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmUnfriendId(f.id)}
                            title="Hủy kết bạn"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#EFE8DC] bg-[#FAF6EE] text-stone-400 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Các nút thao tác: Nhắn tin & Mời chơi */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => openChatWithFriend(f.otherUserId)}
                          className="flex min-h-[34px] items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100 active:scale-95"
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-amber-600" />
                          <span>Nhắn tin</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setInvitePickerFriendId((cur) =>
                              cur === f.otherUserId ? null : f.otherUserId,
                            )
                          }
                          className={`flex min-h-[34px] items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition active:scale-95 ${
                            isPickingInvite
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100'
                          }`}
                        >
                          <Swords className="h-3.5 w-3.5" />
                          <span>Mời chơi</span>
                        </button>
                      </div>

                      {/* Hộp chọn môn thách đấu: Rubik 1v1 hoặc Cờ Caro 1v1 */}
                      {isPickingInvite && (
                        <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] p-2">
                          <button
                            type="button"
                            disabled={busyId !== null}
                            onClick={() => void handleInvite(f.otherUserId, 'rubik')}
                            className="flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white shadow-2xs transition hover:bg-amber-700 disabled:opacity-50"
                          >
                            {busyId === `invite-${f.otherUserId}-rubik` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Box className="h-3.5 w-3.5" />
                            )}
                            <span>Rubik 1v1</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyId !== null}
                            onClick={() => void handleInvite(f.otherUserId, 'caro')}
                            className="flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white shadow-2xs transition hover:bg-teal-700 disabled:opacity-50"
                          >
                            {busyId === `invite-${f.otherUserId}-caro` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Grid3X3 className="h-3.5 w-3.5" />
                            )}
                            <span>Cờ Caro 1v1</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          )}

          {/* ==================== TAB 2: LỜI MỜI KẾT BẠN ==================== */}
          {activeTab === 'requests' && (
            <div className="flex flex-col gap-4">
              {/* Lời mời nhận được */}
              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-extrabold tracking-wide text-stone-700 uppercase">
                  Lời mời nhận được ({incomingRequests.length})
                </span>

                {incomingRequests.length === 0 ? (
                  <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 text-center text-xs text-stone-500">
                    Chưa có lời mời kết bạn mới nào.
                  </div>
                ) : (
                  incomingRequests.map((req) => {
                    const prof = req.otherProfile
                    const name = prof?.displayName ?? 'Người chơi'
                    return (
                      <div
                        key={req.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-[#FFFDF9] p-3 shadow-2xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <FriendAvatar name={name} avatarUrl={prof?.avatarUrl ?? null} />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-black text-stone-800 sm:text-sm">
                              {name}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              Level {prof?.level ?? 1}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void acceptFriendRequest(req.id)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-teal-700"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Chấp nhận</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeFriendship(req.id)}
                            className="inline-flex min-h-[32px] items-center rounded-xl border border-[#E6DFD3] bg-[#F5EFE6] px-2.5 py-1.5 text-xs font-bold text-stone-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                          >
                            Từ chối
                          </button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              {/* Lời mời đã gửi đi */}
              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-extrabold tracking-wide text-stone-700 uppercase">
                  Lời mời đã gửi đi ({outgoingRequests.length})
                </span>

                {outgoingRequests.length === 0 ? (
                  <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-4 text-center text-xs text-stone-500">
                    Bạn chưa gửi lời mời nào đang chờ phản hồi.
                  </div>
                ) : (
                  outgoingRequests.map((req) => {
                    const prof = req.otherProfile
                    const name = prof?.displayName ?? 'Người chơi'
                    return (
                      <div
                        key={req.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-3"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <FriendAvatar name={name} avatarUrl={prof?.avatarUrl ?? null} />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-stone-800 sm:text-sm">
                              {name}
                            </div>
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-700">
                              <Clock className="h-3 w-3" />
                              <span>Đang chờ đồng ý</span>
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void removeFriendship(req.id)}
                          className="rounded-lg border border-[#E6DFD3] bg-[#F5EFE6] px-2.5 py-1 text-[11px] font-bold text-stone-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                        >
                          Thu hồi
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 3: TÌM KIẾM NGƯỜI CHƠI ==================== */}
          {activeTab === 'search' && (
            <div className="flex flex-col gap-3.5">
              <form onSubmit={(e) => void handleRunSearch(e)} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Nhập tên người chơi để tìm..."
                    className="min-h-[40px] w-full rounded-xl border border-[#DFD6C7] bg-[#FFFDF9] pr-3 pl-9 text-xs font-semibold text-stone-800 placeholder:font-normal placeholder:text-stone-400 focus:border-amber-500 focus:outline-none sm:text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearching || !searchQuery.trim()}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white shadow-2xs transition hover:bg-amber-700 disabled:opacity-50"
                >
                  {isSearching ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>Tìm kiếm</span>
                  )}
                </button>
              </form>

              {hasSearched && searchResults.length === 0 ? (
                <div className="rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] px-4 py-8 text-center text-xs text-stone-500">
                  Không tìm thấy người chơi nào khớp với từ khóa &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {searchResults.map((prof) => {
                    const rel = getRelationWith(prof.id)
                    return (
                      <div
                        key={prof.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-3 shadow-2xs"
                      >
                        <Link
                          to={`/profile/${prof.id}`}
                          onClick={closeFriendsDrawer}
                          className="flex min-w-0 items-center gap-2.5"
                        >
                          <FriendAvatar
                            name={prof.displayName}
                            avatarUrl={prof.avatarUrl}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-black text-stone-800 sm:text-sm">
                              {prof.displayName}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              Level {prof.level} • {prof.xp} XP
                            </div>
                          </div>
                        </Link>

                        {rel.status === 'friends' ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-extrabold text-teal-800">
                            <UserCheck className="h-3.5 w-3.5 text-teal-600" />
                            <span>Bạn bè</span>
                          </span>
                        ) : rel.status === 'outgoing_pending' ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#DFD6C7] bg-[#F5EFE6] px-2.5 py-1 text-xs font-bold text-stone-600">
                            <Clock className="h-3.5 w-3.5 text-amber-600" />
                            <span>Đã gửi</span>
                          </span>
                        ) : rel.status === 'incoming_pending' ? (
                          <button
                            type="button"
                            onClick={() => void acceptFriendRequest(rel.friendshipId)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-teal-700"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Đồng ý</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === `req-${prof.id}`}
                            onClick={() => void handleSendReq(prof.id)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-amber-700 disabled:opacity-50"
                          >
                            {busyId === `req-${prof.id}` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <UserPlus className="h-3.5 w-3.5" />
                            )}
                            <span>Kết bạn</span>
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
