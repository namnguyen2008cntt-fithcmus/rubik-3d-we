import { normalizeProfileRow, supabase } from './supabase'
import type { PlayerProfile } from './supabase'

export type InviteGameType = 'rubik' | 'caro'

export type FriendshipRelationState =
  | { status: 'none' }
  | { status: 'outgoing_pending'; friendshipId: string }
  | { status: 'incoming_pending'; friendshipId: string }
  | { status: 'friends'; friendshipId: string }

export interface FriendshipRecord {
  id: string
  senderId: string
  receiverId: string
  status: 'pending' | 'accepted' | 'declined'
  createdAt: string
  otherUserId: string
  otherProfile: PlayerProfile | null
}

export interface GameInviteRecord {
  id: string
  senderId: string
  receiverId: string
  gameType: InviteGameType
  matchId: string
  roomCode: string
  status: 'pending' | 'accepted' | 'declined'
  createdAt: string
  senderProfile: PlayerProfile | null
}

export interface MatchChatMessage {
  id: string
  matchId: string
  gameType: InviteGameType
  senderId: string
  content: string
  createdAt: string
}

export interface DirectChatMessage {
  id: string
  senderId: string
  receiverId: string
  content: string
  isRead: boolean
  createdAt: string
}

function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

export function normalizeFriendshipRow(
  row: Record<string, unknown>,
  myUserId: string,
): Omit<FriendshipRecord, 'otherProfile'> | null {
  const id = String(row.id ?? '')
  const senderId = String(
    row.sender_id ?? row.requester_id ?? row.user_id ?? row.user1_id ?? '',
  )
  const receiverId = String(
    row.receiver_id ?? row.addressee_id ?? row.friend_id ?? row.user2_id ?? '',
  )
  if (!id || !senderId || !receiverId) return null
  if (senderId !== myUserId && receiverId !== myUserId) return null

  const rawStatus = String(row.status ?? 'pending').trim().toLowerCase()
  const status: FriendshipRecord['status'] =
    rawStatus === 'accepted'
      ? 'accepted'
      : rawStatus === 'declined' || rawStatus === 'rejected'
        ? 'declined'
        : 'pending'

  const otherUserId = senderId === myUserId ? receiverId : senderId

  return {
    id,
    senderId,
    receiverId,
    status,
    createdAt: String(row.created_at ?? ''),
    otherUserId,
  }
}

export function normalizeGameInviteRow(
  row: Record<string, unknown>,
): Omit<GameInviteRecord, 'senderProfile'> | null {
  const id = String(row.id ?? '')
  const senderId = String(row.sender_id ?? row.inviter_id ?? row.from_user_id ?? '')
  const receiverId = String(row.receiver_id ?? row.invitee_id ?? row.to_user_id ?? '')
  const rawGame = String(row.game_type ?? row.game ?? 'rubik').trim().toLowerCase()
  const gameType: InviteGameType = rawGame === 'caro' ? 'caro' : 'rubik'
  const matchId = String(row.match_id ?? '')
  const roomCode = String(row.room_code ?? '').trim().toUpperCase()

  if (!id || !senderId || !receiverId) return null

  const rawStatus = String(row.status ?? 'pending').trim().toLowerCase()
  const status: GameInviteRecord['status'] =
    rawStatus === 'accepted'
      ? 'accepted'
      : rawStatus === 'declined' || rawStatus === 'rejected' || rawStatus === 'expired'
        ? 'declined'
        : 'pending'

  return {
    id,
    senderId,
    receiverId,
    gameType,
    matchId,
    roomCode,
    status,
    createdAt: String(row.created_at ?? ''),
  }
}

export function normalizeMatchChatRow(row: Record<string, unknown>): MatchChatMessage | null {
  const id = String(row.id ?? '')
  const matchId = String(row.match_id ?? '')
  const senderId = String(row.sender_id ?? row.user_id ?? '')
  const content = String(row.content ?? row.message ?? row.text ?? '').trim()
  const rawGame = String(row.game_type ?? 'rubik').trim().toLowerCase()
  const gameType: InviteGameType = rawGame === 'caro' ? 'caro' : 'rubik'

  if (!id || !matchId || !senderId || !content) return null

  return {
    id,
    matchId,
    gameType,
    senderId,
    content,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  }
}

export function normalizeDirectMessageRow(
  row: Record<string, unknown>,
): DirectChatMessage | null {
  const id = String(row.id ?? '')
  const senderId = String(row.sender_id ?? row.from_user_id ?? '')
  const receiverId = String(row.receiver_id ?? row.to_user_id ?? '')
  const content = String(row.content ?? row.message ?? row.text ?? '').trim()
  if (!id || !senderId || !receiverId || !content) return null

  const isRead = Boolean(row.is_read ?? row.read ?? false)

  return {
    id,
    senderId,
    receiverId,
    content,
    isRead,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  }
}

export async function fetchProfilesMapByIds(
  userIds: string[],
): Promise<Map<string, PlayerProfile>> {
  const map = new Map<string, PlayerProfile>()
  if (!supabase || userIds.length === 0) return map

  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)))
  if (uniqueIds.length === 0) return map

  const { data } = await supabase.from('profiles').select('*').in('id', uniqueIds)
  if (data) {
    for (const raw of data as Array<Record<string, unknown>>) {
      const prof = normalizeProfileRow(raw, null)
      if (prof.id) {
        map.set(prof.id, prof)
      }
    }
  }
  return map
}

/**
 * Tải toàn bộ danh sách quan hệ bạn bè & lời mời đang chờ của người dùng hiện tại
 */
export async function fetchUserFriendships(myUserId: string): Promise<FriendshipRecord[]> {
  if (!supabase || !myUserId) return []

  const { data, error } = await supabase.from('friendships').select('*').limit(500)
  if (error || !data) return []

  const parsed = (data as Array<Record<string, unknown>>)
    .map((r) => normalizeFriendshipRow(r, myUserId))
    .filter((item): item is Omit<FriendshipRecord, 'otherProfile'> => item !== null && item.status !== 'declined')

  const otherIds = parsed.map((p) => p.otherUserId)
  const profileMap = await fetchProfilesMapByIds(otherIds)

  return parsed.map((item) => ({
    ...item,
    otherProfile: profileMap.get(item.otherUserId) ?? null,
  }))
}

/**
 * Tìm kiếm người chơi theo tên hiển thị / username / full_name trong bảng `profiles`
 * (Hỗ trợ cả tìm kiếm không dấu Tiếng Việt mượt mà)
 */
export async function searchPlayerProfiles(
  query: string,
  myUserId: string,
): Promise<PlayerProfile[]> {
  if (!supabase) return []
  const trimmed = query.trim()
  if (!trimmed) return []

  const { data, error } = await supabase.from('profiles').select('*').limit(300)
  if (error || !data) return []

  const needle = stripVietnameseDiacritics(trimmed)

  const matched: PlayerProfile[] = []
  for (const raw of data as Array<Record<string, unknown>>) {
    const prof = normalizeProfileRow(raw, null)
    if (!prof.id || prof.id === myUserId) continue

    const candidates = [
      prof.displayName,
      String(raw.username ?? ''),
      String(raw.full_name ?? ''),
      String(raw.display_name ?? ''),
    ]
    const isHit = candidates.some(
      (str) => str && stripVietnameseDiacritics(str).includes(needle),
    )
    if (isHit) {
      matched.push(prof)
    }
  }

  matched.sort((a, b) => b.xp - a.xp)
  return matched.slice(0, 25)
}

let cachedFriendReqParamKey: string | null = null

/**
 * Gửi lời mời kết bạn thông qua RPC `send_friend_request`
 */
export async function sendFriendRequestRpc(
  targetUserId: string,
): Promise<{ ok: boolean; errorMessage: string | null }> {
  if (!supabase) {
    return { ok: false, errorMessage: 'Chưa kết nối Supabase.' }
  }

  const candidateParamKeys = cachedFriendReqParamKey
    ? [
        cachedFriendReqParamKey,
        'p_target_id',
        'p_receiver_id',
        'p_friend_id',
        'p_addressee_id',
        'p_user_id',
      ]
    : ['p_target_id', 'p_receiver_id', 'p_friend_id', 'p_addressee_id', 'p_user_id']

  const tried = new Set<string>()
  let lastErr = 'Không thể gửi lời mời kết bạn.'

  for (const key of candidateParamKeys) {
    if (tried.has(key)) continue
    tried.add(key)

    const { error } = await supabase.rpc('send_friend_request', {
      [key]: targetUserId,
    })

    if (!error) {
      cachedFriendReqParamKey = key
      return { ok: true, errorMessage: null }
    }

    lastErr = error.message
    const isSigMismatch =
      error.code === 'PGRST202' ||
      error.message.includes('Could not find the function') ||
      error.message.includes(key)

    if (!isSigMismatch) {
      return { ok: false, errorMessage: error.message }
    }
  }

  return { ok: false, errorMessage: lastErr }
}

/**
 * Chấp nhận lời mời kết bạn (`status = 'accepted'`)
 */
export async function acceptFriendRequestDb(friendshipId: string): Promise<boolean> {
  if (!supabase || !friendshipId) return false
  const { error } = await supabase
    .from('friendships')
    .update({ status: 'accepted' })
    .eq('id', friendshipId)
  return !error
}

/**
 * Từ chối lời mời hoặc hủy kết bạn
 */
export async function removeFriendshipDb(friendshipId: string): Promise<boolean> {
  if (!supabase || !friendshipId) return false

  const { error } = await supabase.from('friendships').delete().eq('id', friendshipId)
  if (!error) return true

  const fallback = await supabase
    .from('friendships')
    .update({ status: 'declined' })
    .eq('id', friendshipId)
  return !fallback.error
}

/**
 * Tạo lời mời chơi game Realtime vào bảng `game_invites`
 */
export async function createGameInviteDb(params: {
  senderId: string
  receiverId: string
  gameType: InviteGameType
  matchId: string
  roomCode: string
}): Promise<{ ok: boolean; errorMessage: string | null }> {
  if (!supabase) {
    return { ok: false, errorMessage: 'Chưa kết nối Supabase.' }
  }

  const { error } = await supabase.from('game_invites').insert({
    sender_id: params.senderId,
    receiver_id: params.receiverId,
    game_type: params.gameType,
    match_id: params.matchId,
    room_code: params.roomCode,
    status: 'pending',
  })

  if (error) {
    return { ok: false, errorMessage: error.message }
  }
  return { ok: true, errorMessage: null }
}

export async function fetchPendingIncomingInvites(
  myUserId: string,
): Promise<GameInviteRecord[]> {
  if (!supabase || !myUserId) return []

  const cutoffMs = Date.now() - 10 * 60 * 1000
  const { data, error } = await supabase
    .from('game_invites')
    .select('*')
    .eq('receiver_id', myUserId)
    .eq('status', 'pending')
    .limit(20)

  if (error || !data) return []

  const parsed = (data as Array<Record<string, unknown>>)
    .map(normalizeGameInviteRow)
    .filter((item): item is Omit<GameInviteRecord, 'senderProfile'> => {
      if (!item) return false
      if (item.createdAt) {
        const ts = new Date(item.createdAt).getTime()
        if (Number.isFinite(ts) && ts < cutoffMs) return false
      }
      return true
    })

  const senderMap = await fetchProfilesMapByIds(parsed.map((i) => i.senderId))
  return parsed.map((item) => ({
    ...item,
    senderProfile: senderMap.get(item.senderId) ?? null,
  }))
}

export async function updateGameInviteStatusDb(
  inviteId: string,
  status: 'accepted' | 'declined',
): Promise<void> {
  if (!supabase || !inviteId) return
  await supabase.from('game_invites').update({ status }).eq('id', inviteId)
}

// ==================== CHAT TRONG TRẬN ĐẤU (`match_messages`) ====================
let matchMsgSenderCol: 'sender_id' | 'user_id' = 'sender_id'
let matchMsgContentCol: 'content' | 'message' = 'content'
let matchMsgHasGameType = true

export async function fetchMatchMessages(
  matchId: string,
  gameType: InviteGameType,
): Promise<MatchChatMessage[]> {
  if (!supabase || !matchId) return []

  const { data, error } = await supabase
    .from('match_messages')
    .select('*')
    .eq('match_id', matchId)
    .limit(200)

  if (error || !data) return []

  const list = (data as Array<Record<string, unknown>>)
    .filter((raw) => {
      if ('game_type' in raw && raw.game_type) {
        return String(raw.game_type).toLowerCase() === gameType
      }
      return true
    })
    .map(normalizeMatchChatRow)
    .filter((m): m is MatchChatMessage => m !== null)

  list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  return list
}

export async function sendMatchMessageDb(params: {
  matchId: string
  gameType: InviteGameType
  senderId: string
  content: string
}): Promise<MatchChatMessage | null> {
  if (!supabase) return null
  const cleanText = params.content.trim().slice(0, 300)
  if (!cleanText) return null

  for (let attempt = 0; attempt < 4; attempt++) {
    const payload: Record<string, unknown> = {
      match_id: params.matchId,
      [matchMsgSenderCol]: params.senderId,
      [matchMsgContentCol]: cleanText,
    }
    if (matchMsgHasGameType) {
      payload.game_type = params.gameType
    }

    const { data, error } = await supabase
      .from('match_messages')
      .insert(payload)
      .select('*')
      .single()

    if (!error && data) {
      return normalizeMatchChatRow(data as Record<string, unknown>)
    }

    const msg = error?.message ?? ''
    if (msg.includes("'sender_id'") && matchMsgSenderCol === 'sender_id') {
      matchMsgSenderCol = 'user_id'
      continue
    }
    if (msg.includes("'content'") && matchMsgContentCol === 'content') {
      matchMsgContentCol = 'message'
      continue
    }
    if (msg.includes("'game_type'") && matchMsgHasGameType) {
      matchMsgHasGameType = false
      continue
    }
    break
  }

  return null
}

export function subscribeToMatchMessagesRealtime(
  matchId: string,
  gameType: InviteGameType,
  onNewMessage: (msg: MatchChatMessage) => void,
): () => void {
  if (!supabase || !matchId) return () => {}

  let active = true

  const channel = supabase
    .channel(`match_chat_${gameType}_${matchId}_${Math.random().toString(36).slice(2, 6)}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'match_messages',
        filter: `match_id=eq.${matchId}`,
      },
      (payload) => {
        if (!active || !payload.new) return
        const raw = payload.new as Record<string, unknown>
        if ('game_type' in raw && raw.game_type && String(raw.game_type).toLowerCase() !== gameType) {
          return
        }
        const parsed = normalizeMatchChatRow(raw)
        if (parsed) {
          onNewMessage(parsed)
        }
      },
    )
    .subscribe()

  return () => {
    active = false
    void supabase?.removeChannel(channel)
  }
}

// ==================== CHAT BẠN BÈ BÊN NGOÀI (`direct_messages` & `mark_dm_read`) ====================
let dmContentCol: 'content' | 'message' = 'content'
let cachedMarkDmParamKey: string | null = null

export async function fetchAllDirectMessagesForUser(
  myUserId: string,
): Promise<DirectChatMessage[]> {
  if (!supabase || !myUserId) return []

  const { data, error } = await supabase
    .from('direct_messages')
    .select('*')
    .or(`sender_id.eq.${myUserId},receiver_id.eq.${myUserId}`)
    .limit(600)

  if (error || !data) return []

  const list = (data as Array<Record<string, unknown>>)
    .map(normalizeDirectMessageRow)
    .filter((m): m is DirectChatMessage => m !== null)

  list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  return list
}

export async function sendDirectMessageDb(params: {
  senderId: string
  receiverId: string
  content: string
}): Promise<DirectChatMessage | null> {
  if (!supabase) return null
  const cleanText = params.content.trim().slice(0, 500)
  if (!cleanText) return null

  for (let attempt = 0; attempt < 2; attempt++) {
    const payload: Record<string, unknown> = {
      sender_id: params.senderId,
      receiver_id: params.receiverId,
      [dmContentCol]: cleanText,
      is_read: false,
    }

    const { data, error } = await supabase
      .from('direct_messages')
      .insert(payload)
      .select('*')
      .single()

    if (!error && data) {
      return normalizeDirectMessageRow(data as Record<string, unknown>)
    }

    if (error?.message?.includes("'content'") && dmContentCol === 'content') {
      dmContentCol = 'message'
      continue
    }
    break
  }

  return null
}

/**
 * Đánh dấu đã đọc tin nhắn trực tiếp từ `friendId` qua RPC `mark_dm_read`
 */
export async function markDirectMessagesReadRpc(
  myUserId: string,
  friendId: string,
): Promise<void> {
  if (!supabase || !myUserId || !friendId) return

  const candidateKeys = cachedMarkDmParamKey
    ? [cachedMarkDmParamKey, 'p_sender_id', 'p_friend_id', 'p_other_user_id', 'friend_id']
    : ['p_sender_id', 'p_friend_id', 'p_other_user_id', 'friend_id']

  const tried = new Set<string>()
  for (const key of candidateKeys) {
    if (tried.has(key)) continue
    tried.add(key)

    const { error } = await supabase.rpc('mark_dm_read', {
      [key]: friendId,
    })

    if (!error) {
      cachedMarkDmParamKey = key
      return
    }

    const isSigMismatch =
      error.code === 'PGRST202' ||
      error.message.includes('Could not find the function') ||
      error.message.includes(key)

    if (!isSigMismatch) {
      break
    }
  }

  // Dự phòng cập nhật trực tiếp nếu cần
  await supabase
    .from('direct_messages')
    .update({ is_read: true })
    .eq('sender_id', friendId)
    .eq('receiver_id', myUserId)
    .eq('is_read', false)
}
