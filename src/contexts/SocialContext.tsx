import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { createPrivateCaroMatch } from '../lib/caroMatchmaking'
import { createPrivateMatch } from '../lib/matchmaking'
import {
  acceptFriendRequestDb,
  createGameInviteDb,
  fetchAllDirectMessagesForUser,
  fetchPendingIncomingInvites,
  fetchProfilesMapByIds,
  fetchUserFriendships,
  markDirectMessagesReadRpc,
  normalizeDirectMessageRow,
  normalizeGameInviteRow,
  removeFriendshipDb,
  sendDirectMessageDb,
  sendFriendRequestRpc,
  updateGameInviteStatusDb,
} from '../lib/social'
import type {
  DirectChatMessage,
  FriendshipRecord,
  FriendshipRelationState,
  GameInviteRecord,
  InviteGameType,
} from '../lib/social'
import { soundManager } from '../lib/sound'
import { normalizeProfileRow, supabase } from '../lib/supabase'
import { useAuth } from './useAuth'
import { SocialContext } from './useSocial'
import type { SocialContextValue } from './useSocial'

export function SocialProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [friendships, setFriendships] = useState<FriendshipRecord[]>([])
  const [incomingInvites, setIncomingInvites] = useState<GameInviteRecord[]>([])
  const [allDms, setAllDms] = useState<DirectChatMessage[]>([])

  const [isFriendsDrawerOpen, setIsFriendsDrawerOpen] = useState(false)
  const [isChatWidgetOpen, setIsChatWidgetOpen] = useState(false)
  const [activeChatFriendId, setActiveChatFriendId] = useState<string | null>(null)

  const userId = user?.id ?? ''
  const isChatOpenRef = useRef(isChatWidgetOpen)
  const activeFriendIdRef = useRef<string | null>(activeChatFriendId)
  const seenInviteIdsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    isChatOpenRef.current = isChatWidgetOpen
    activeFriendIdRef.current = activeChatFriendId
  }, [activeChatFriendId, isChatWidgetOpen])

  const refreshSocialData = useCallback(async () => {
    if (!userId) {
      setFriendships([])
      setIncomingInvites([])
      setAllDms([])
      return
    }

    const [fList, invList, dmList] = await Promise.all([
      fetchUserFriendships(userId),
      fetchPendingIncomingInvites(userId),
      fetchAllDirectMessagesForUser(userId),
    ])

    for (const inv of invList) {
      seenInviteIdsRef.current.add(inv.id)
    }

    setFriendships(fList)
    setIncomingInvites(invList)
    setAllDms(dmList)
  }, [userId])

  // Tải ban đầu và đăng ký kênh Supabase Realtime cho cả 3 bảng toàn cục: `friendships`, `game_invites`, `direct_messages`
  useEffect(() => {
    if (!userId || !supabase) {
      return
    }

    let active = true
    const initTimer = window.setTimeout(() => {
      if (active) void refreshSocialData()
    }, 0)

    const client = supabase
    const channel = client
      .channel(`global_social_${userId}_${Math.random().toString(36).slice(2, 6)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friendships' },
        () => {
          if (!active) return
          void fetchUserFriendships(userId).then((fList) => {
            if (active) setFriendships(fList)
          })
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'game_invites',
          filter: `receiver_id=eq.${userId}`,
        },
        (payload) => {
          if (!active) return
          if (payload.eventType === 'INSERT' && payload.new) {
            const parsed = normalizeGameInviteRow(payload.new as Record<string, unknown>)
            if (parsed && parsed.status === 'pending' && !seenInviteIdsRef.current.has(parsed.id)) {
              seenInviteIdsRef.current.add(parsed.id)
              soundManager.playInviteNotification()
              void fetchProfilesMapByIds([parsed.senderId]).then((map) => {
                if (!active) return
                const enriched: GameInviteRecord = {
                  ...parsed,
                  senderProfile: map.get(parsed.senderId) ?? null,
                }
                setIncomingInvites((prev) =>
                  prev.some((x) => x.id === enriched.id) ? prev : [enriched, ...prev],
                )
              })
              return
            }
          }

          void fetchPendingIncomingInvites(userId).then((list) => {
            if (active) setIncomingInvites(list)
          })
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'direct_messages',
          filter: `receiver_id=eq.${userId}`,
        },
        (payload) => {
          if (!active) return
          if (payload.eventType === 'INSERT' && payload.new) {
            const msg = normalizeDirectMessageRow(payload.new as Record<string, unknown>)
            if (!msg) return

            const isCurrentlyViewingThisFriend =
              isChatOpenRef.current && activeFriendIdRef.current === msg.senderId

            if (isCurrentlyViewingThisFriend) {
              const readMsg: DirectChatMessage = { ...msg, isRead: true }
              setAllDms((prev) =>
                prev.some((m) => m.id === readMsg.id) ? prev : [...prev, readMsg],
              )
              void markDirectMessagesReadRpc(userId, msg.senderId)
            } else {
              setAllDms((prev) => {
                if (prev.some((m) => m.id === msg.id)) return prev
                soundManager.playChatPing()
                return [...prev, msg]
              })
            }
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const msg = normalizeDirectMessageRow(payload.new as Record<string, unknown>)
            if (!msg) return
            setAllDms((prev) => prev.map((m) => (m.id === msg.id ? msg : m)))
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'direct_messages',
          filter: `sender_id=eq.${userId}`,
        },
        (payload) => {
          if (!active || !payload.new) return
          const msg = normalizeDirectMessageRow(payload.new as Record<string, unknown>)
          if (!msg) return
          setAllDms((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
        },
        (payload) => {
          if (!active || !payload.new) return
          const updatedProf = normalizeProfileRow(
            payload.new as Record<string, unknown>,
            null,
          )
          if (!updatedProf.id) return

          setFriendships((prev) =>
            prev.some((f) => f.otherUserId === updatedProf.id)
              ? prev.map((f) =>
                  f.otherUserId === updatedProf.id
                    ? { ...f, otherProfile: updatedProf }
                    : f,
                )
              : prev,
          )
          setIncomingInvites((prev) =>
            prev.some((inv) => inv.senderId === updatedProf.id)
              ? prev.map((inv) =>
                  inv.senderId === updatedProf.id
                    ? { ...inv, senderProfile: updatedProf }
                    : inv,
                )
              : prev,
          )
        },
      )
      .subscribe()

    return () => {
      active = false
      window.clearTimeout(initTimer)
      void client.removeChannel(channel)
    }
  }, [refreshSocialData, userId])

  // Khi mở cuộc trò chuyện với 1 người bạn, tự động gọi `mark_dm_read(friendId)` để xóa chấm đỏ
  const markFriendThreadAsRead = useCallback(
    (friendId: string) => {
      if (!userId || !friendId) return
      setAllDms((prev) => {
        let changed = false
        const next = prev.map((m) => {
          if (m.senderId === friendId && m.receiverId === userId && !m.isRead) {
            changed = true
            return { ...m, isRead: true }
          }
          return m
        })
        if (changed) {
          void markDirectMessagesReadRpc(userId, friendId)
        }
        return changed ? next : prev
      })
    },
    [userId],
  )

  const openFriendsDrawer = useCallback(() => setIsFriendsDrawerOpen(true), [])
  const closeFriendsDrawer = useCallback(() => setIsFriendsDrawerOpen(false), [])

  const openChatWithFriend = useCallback(
    (friendId: string) => {
      setIsFriendsDrawerOpen(false)
      setActiveChatFriendId(friendId)
      setIsChatWidgetOpen(true)
      markFriendThreadAsRead(friendId)
    },
    [markFriendThreadAsRead],
  )

  const selectChatFriend = useCallback(
    (friendId: string | null) => {
      setActiveChatFriendId(friendId)
      if (friendId) {
        markFriendThreadAsRead(friendId)
      }
    },
    [markFriendThreadAsRead],
  )

  const toggleChatWidget = useCallback(() => {
    setIsChatWidgetOpen((prev) => {
      const next = !prev
      if (next && activeFriendIdRef.current) {
        markFriendThreadAsRead(activeFriendIdRef.current)
      }
      return next
    })
  }, [markFriendThreadAsRead])

  const closeChatWidget = useCallback(() => setIsChatWidgetOpen(false), [])

  const friends = useMemo(
    () => (userId ? friendships.filter((f) => f.status === 'accepted') : []),
    [friendships, userId],
  )

  const incomingRequests = useMemo(
    () =>
      userId
        ? friendships.filter((f) => f.status === 'pending' && f.receiverId === userId)
        : [],
    [friendships, userId],
  )

  const outgoingRequests = useMemo(
    () =>
      userId
        ? friendships.filter((f) => f.status === 'pending' && f.senderId === userId)
        : [],
    [friendships, userId],
  )

  const getRelationWith = useCallback(
    (targetUserId: string): FriendshipRelationState => {
      if (!userId || !targetUserId) return { status: 'none' }
      const found = friendships.find((f) => f.otherUserId === targetUserId)
      if (!found) return { status: 'none' }
      if (found.status === 'accepted') {
        return { status: 'friends', friendshipId: found.id }
      }
      if (found.senderId === userId) {
        return { status: 'outgoing_pending', friendshipId: found.id }
      }
      return { status: 'incoming_pending', friendshipId: found.id }
    },
    [friendships, userId],
  )

  const sendFriendRequest = useCallback(
    async (targetUserId: string) => {
      const res = await sendFriendRequestRpc(targetUserId)
      if (res.ok) {
        await refreshSocialData()
      }
      return res
    },
    [refreshSocialData],
  )

  const acceptFriendRequest = useCallback(
    async (friendshipId: string) => {
      const ok = await acceptFriendRequestDb(friendshipId)
      if (ok) {
        await refreshSocialData()
      }
    },
    [refreshSocialData],
  )

  const removeFriendship = useCallback(
    async (friendshipId: string) => {
      const ok = await removeFriendshipDb(friendshipId)
      if (ok) {
        await refreshSocialData()
      }
    },
    [refreshSocialData],
  )

  /**
   * Tạo phòng riêng mới (Rubik 3x3 hoặc Cờ Caro 15x15), lưu vào `game_invites`,
   * và đưa chủ phòng vào thẳng sảnh chờ phòng đó.
   */
  const inviteFriendToGame = useCallback(
    async (
      friendId: string,
      gameType: InviteGameType,
    ): Promise<{ ok: boolean; errorMessage: string | null }> => {
      if (!userId) {
        return { ok: false, errorMessage: 'Vui lòng đăng nhập để mời bạn bè.' }
      }

      try {
        if (gameType === 'rubik') {
          const match = await createPrivateMatch(userId, 3)
          if (!match.roomCode) {
            return { ok: false, errorMessage: 'Không thể tạo mã phòng Rubik.' }
          }
          const invRes = await createGameInviteDb({
            senderId: userId,
            receiverId: friendId,
            gameType: 'rubik',
            matchId: match.id,
            roomCode: match.roomCode,
          })
          if (!invRes.ok) return invRes

          setIsFriendsDrawerOpen(false)
          navigate(`/games/rubik?hostMatchId=${encodeURIComponent(match.id)}`)
          return { ok: true, errorMessage: null }
        }

        const caroMatch = await createPrivateCaroMatch(userId)
        if (!caroMatch.roomCode) {
          return { ok: false, errorMessage: 'Không thể tạo mã phòng Cờ Caro.' }
        }
        const invRes = await createGameInviteDb({
          senderId: userId,
          receiverId: friendId,
          gameType: 'caro',
          matchId: caroMatch.id,
          roomCode: caroMatch.roomCode,
        })
        if (!invRes.ok) return invRes

        setIsFriendsDrawerOpen(false)
        navigate(`/games/caro?hostMatchId=${encodeURIComponent(caroMatch.id)}`)
        return { ok: true, errorMessage: null }
      } catch (err) {
        return {
          ok: false,
          errorMessage: err instanceof Error ? err.message : 'Không thể tạo phòng mời đấu.',
        }
      }
    },
    [navigate, userId],
  )

  const acceptGameInvite = useCallback(
    async (invite: GameInviteRecord) => {
      setIncomingInvites((prev) => prev.filter((x) => x.id !== invite.id))
      await updateGameInviteStatusDb(invite.id, 'accepted')
      const targetPath =
        invite.gameType === 'caro'
          ? `/games/caro?joinRoom=${encodeURIComponent(invite.roomCode)}`
          : `/games/rubik?joinRoom=${encodeURIComponent(invite.roomCode)}`
      navigate(targetPath)
    },
    [navigate],
  )

  const declineGameInvite = useCallback(async (inviteId: string) => {
    setIncomingInvites((prev) => prev.filter((x) => x.id !== inviteId))
    await updateGameInviteStatusDb(inviteId, 'declined')
  }, [])

  const { directMessagesByFriend, unreadCountByFriend, totalUnreadDmCount } = useMemo(() => {
    const byFriend: Record<string, DirectChatMessage[]> = {}
    const unreadMap: Record<string, number> = {}
    let totalUnread = 0

    if (!userId) {
      return {
        directMessagesByFriend: byFriend,
        unreadCountByFriend: unreadMap,
        totalUnreadDmCount: 0,
      }
    }

    for (const msg of allDms) {
      const friendId = msg.senderId === userId ? msg.receiverId : msg.senderId
      if (!byFriend[friendId]) {
        byFriend[friendId] = []
      }
      byFriend[friendId].push(msg)

      if (msg.receiverId === userId && !msg.isRead) {
        unreadMap[friendId] = (unreadMap[friendId] ?? 0) + 1
        totalUnread++
      }
    }

    return {
      directMessagesByFriend: byFriend,
      unreadCountByFriend: unreadMap,
      totalUnreadDmCount: totalUnread,
    }
  }, [allDms, userId])

  const sendDirectMessage = useCallback(
    async (friendId: string, content: string) => {
      if (!userId || !friendId) return
      const created = await sendDirectMessageDb({
        senderId: userId,
        receiverId: friendId,
        content,
      })
      if (created) {
        setAllDms((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]))
      }
    },
    [userId],
  )

  const value = useMemo<SocialContextValue>(
    () => ({
      friends,
      incomingRequests,
      outgoingRequests,
      pendingIncomingCount: incomingRequests.length,
      isFriendsDrawerOpen,
      openFriendsDrawer,
      closeFriendsDrawer,
      getRelationWith,
      sendFriendRequest,
      acceptFriendRequest,
      removeFriendship,
      refreshSocialData,
      incomingInvites: userId ? incomingInvites : [],
      inviteFriendToGame,
      acceptGameInvite,
      declineGameInvite,
      isChatWidgetOpen,
      activeChatFriendId,
      openChatWithFriend,
      toggleChatWidget,
      closeChatWidget,
      selectChatFriend,
      directMessagesByFriend,
      unreadCountByFriend,
      totalUnreadDmCount,
      sendDirectMessage,
    }),
    [
      acceptFriendRequest,
      acceptGameInvite,
      activeChatFriendId,
      closeChatWidget,
      closeFriendsDrawer,
      declineGameInvite,
      directMessagesByFriend,
      friends,
      getRelationWith,
      incomingInvites,
      incomingRequests,
      inviteFriendToGame,
      isChatWidgetOpen,
      isFriendsDrawerOpen,
      openChatWithFriend,
      openFriendsDrawer,
      outgoingRequests,
      refreshSocialData,
      removeFriendship,
      selectChatFriend,
      sendDirectMessage,
      sendFriendRequest,
      toggleChatWidget,
      totalUnreadDmCount,
      unreadCountByFriend,
      userId,
    ],
  )

  return <SocialContext.Provider value={value}>{children}</SocialContext.Provider>
}
