import { createContext, useContext } from 'react'
import type {
  DirectChatMessage,
  FriendshipRecord,
  FriendshipRelationState,
  GameInviteRecord,
  InviteGameType,
} from '../lib/social'

export interface SocialContextValue {
  friends: FriendshipRecord[]
  incomingRequests: FriendshipRecord[]
  outgoingRequests: FriendshipRecord[]
  pendingIncomingCount: number

  // Ngăn kéo Bạn bè (FriendsDrawer)
  isFriendsDrawerOpen: boolean
  openFriendsDrawer: () => void
  closeFriendsDrawer: () => void

  // Thao tác quan hệ bạn bè
  getRelationWith: (targetUserId: string) => FriendshipRelationState
  sendFriendRequest: (targetUserId: string) => Promise<{ ok: boolean; errorMessage: string | null }>
  acceptFriendRequest: (friendshipId: string) => Promise<void>
  removeFriendship: (friendshipId: string) => Promise<void>
  refreshSocialData: () => Promise<void>

  // Lời mời chơi game Realtime (GameInviteBanner)
  incomingInvites: GameInviteRecord[]
  inviteFriendToGame: (
    friendId: string,
    gameType: InviteGameType,
  ) => Promise<{ ok: boolean; errorMessage: string | null }>
  acceptGameInvite: (invite: GameInviteRecord) => Promise<void>
  declineGameInvite: (inviteId: string) => Promise<void>

  // Chat trực tiếp với bạn bè ở giao diện bên ngoài (FriendChatWidget)
  isChatWidgetOpen: boolean
  activeChatFriendId: string | null
  openChatWithFriend: (friendId: string) => void
  toggleChatWidget: () => void
  closeChatWidget: () => void
  selectChatFriend: (friendId: string | null) => void
  directMessagesByFriend: Record<string, DirectChatMessage[]>
  unreadCountByFriend: Record<string, number>
  totalUnreadDmCount: number
  sendDirectMessage: (friendId: string, content: string) => Promise<void>
}

export const SocialContext = createContext<SocialContextValue | null>(null)

export function useSocial(): SocialContextValue {
  const ctx = useContext(SocialContext)
  if (!ctx) {
    throw new Error('useSocial must be used within a SocialProvider')
  }
  return ctx
}
