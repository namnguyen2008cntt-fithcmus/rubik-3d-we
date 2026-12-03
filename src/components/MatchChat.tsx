import { MessageSquare, Send, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  fetchMatchMessages,
  sendMatchMessageDb,
  subscribeToMatchMessagesRealtime,
} from '../lib/social'
import type { InviteGameType, MatchChatMessage } from '../lib/social'
import { soundManager } from '../lib/sound'

const QUICK_MATCH_PHRASES = [
  'Chào bạn! 👋',
  'Nước đi hay lắm! 🔥',
  'Chờ mình chút nhé 😅',
  'Chơi tiếp ván nữa không? 🔄',
] as const

interface MatchChatProps {
  matchId: string
  gameType: InviteGameType
  myUserId: string
  opponentName: string
}

function formatMsgTime(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

/**
 * Khung Chat trực tiếp với đối thủ TRONG phòng đấu Online 1v1 (`Rubik` & `Cờ Caro`):
 * - Máy tính (`lg:`): Hiển thị khung chat gọn ngay bên cạnh/dưới bàn chơi.
 * - Điện thoại (`< lg`): Nút bong bóng chat nổi ở góc dưới trái kèm chấm đỏ đếm tin chưa đọc.
 */
export function MatchChat({
  matchId,
  gameType,
  myUserId,
  opponentName,
}: MatchChatProps) {
  const [messages, setMessages] = useState<MatchChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [mobileUnread, setMobileUnread] = useState(0)

  const isMobileOpenRef = useRef(isMobileOpen)
  const desktopEndRef = useRef<HTMLDivElement | null>(null)
  const mobileEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    isMobileOpenRef.current = isMobileOpen
  }, [isMobileOpen])

  useEffect(() => {
    if (!matchId) return

    let active = true
    void fetchMatchMessages(matchId, gameType).then((initial) => {
      if (active) setMessages(initial)
    })

    const unsub = subscribeToMatchMessagesRealtime(matchId, gameType, (incoming) => {
      if (!active) return
      setMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev
        if (incoming.senderId !== myUserId) {
          soundManager.playChatPing()
          if (!isMobileOpenRef.current) {
            setMobileUnread((c) => c + 1)
          }
        }
        return [...prev, incoming]
      })
    })

    return () => {
      active = false
      unsub()
    }
  }, [gameType, matchId, myUserId])

  useEffect(() => {
    desktopEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    if (isMobileOpen) {
      mobileEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [isMobileOpen, messages.length])

  const handleSend = async (textOverride?: string) => {
    if (!myUserId || !matchId || isSending) return
    const text = (textOverride ?? draft).trim().slice(0, 300)
    if (!text) return
    if (textOverride === undefined) {
      setDraft('')
    }
    setIsSending(true)
    try {
      const sent = await sendMatchMessageDb({
        matchId,
        gameType,
        senderId: myUserId,
        content: text,
      })
      if (sent) {
        setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]))
      }
    } finally {
      setIsSending(false)
    }
  }

  const renderChatBody = (endRef: React.RefObject<HTMLDivElement | null>) => (
    <>
      {/* Vùng hiển thị tin nhắn */}
      <div className="h-[155px] space-y-2 overflow-y-auto bg-[#FAF7F2]/60 px-3 py-2.5">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-[11px] text-stone-400">
            Gửi lời chào tới {opponentName} trong lúc thi đấu nhé!
          </div>
        ) : (
          messages.map((m) => {
            const isMine = m.senderId === myUserId
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-xs break-words shadow-2xs ${
                    isMine
                      ? 'rounded-br-sm bg-amber-600 font-medium text-white'
                      : 'rounded-bl-sm border border-[#E6DFD3] bg-[#FFFDF9] font-medium text-stone-800'
                  }`}
                >
                  {m.content}
                </div>
                <span className="mt-0.5 px-1 text-[9px] text-stone-400">
                  {isMine ? 'Bạn' : opponentName} • {formatMsgTime(m.createdAt)}
                </span>
              </div>
            )
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Thanh Chat nhanh */}
      <div className="flex gap-1.5 overflow-x-auto border-t border-[#EFE8DC] bg-[#FAF6EE] px-2.5 py-1.5">
        {QUICK_MATCH_PHRASES.map((phrase) => (
          <button
            key={phrase}
            type="button"
            disabled={isSending}
            onClick={() => void handleSend(phrase)}
            className="shrink-0 rounded-full border border-[#DFD6C7] bg-white px-2.5 py-1 text-[11px] font-bold whitespace-nowrap text-stone-700 transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800 active:scale-95 disabled:opacity-50"
          >
            {phrase}
          </button>
        ))}
      </div>

      {/* Ô nhập tự do (tối đa 300 ký tự) */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void handleSend()
        }}
        className="flex items-center gap-1.5 border-t border-[#E6DFD3] bg-[#FFFDF9] p-2"
      >
        <input
          type="text"
          maxLength={300}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Nhắn với đối thủ (tối đa 300 ký tự)..."
          className="min-h-[34px] flex-1 rounded-xl border border-[#DFD6C7] bg-[#FAF7F2] px-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSending || !draft.trim()}
          aria-label="Gửi chat trận đấu"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-2xs transition hover:bg-teal-700 active:scale-95 disabled:opacity-45"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </>
  )

  return (
    <>
      {/* 1. Khung Chat cố định bên cạnh/dưới trên Máy tính (`lg:flex`) */}
      <div className="hidden min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] shadow-xs lg:flex">
        <div className="flex items-center justify-between border-b border-[#E6DFD3] bg-[#FAF6EE] px-3.5 py-2">
          <span className="flex items-center gap-1.5 text-xs font-extrabold text-stone-800 uppercase">
            <MessageSquare className="h-3.5 w-3.5 text-teal-600" />
            <span>Chat Trong Trận</span>
          </span>
          <span className="max-w-[160px] truncate text-[11px] font-semibold text-stone-500">
            vs {opponentName}
          </span>
        </div>
        {renderChatBody(desktopEndRef)}
      </div>

      {/* 2. Bong bóng Chat nổi gọn trên Điện thoại / Tablet (`lg:hidden`) */}
      <div className="fixed bottom-4 left-4 z-40 flex flex-col items-start gap-2 lg:hidden">
        {isMobileOpen && (
          <div className="flex w-[calc(100vw-32px)] max-w-[350px] flex-col overflow-hidden rounded-2xl border border-[#DFD6C7] bg-[#FFFDF9] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6DFD3] bg-[#FAF6EE] px-3.5 py-2.5">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-stone-800">
                <MessageSquare className="h-3.5 w-3.5 text-teal-600" />
                <span>Chat vs {opponentName}</span>
              </span>
              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                aria-label="Thu gọn chat trận đấu"
                className="rounded-lg p-1 text-stone-500 hover:bg-[#EFE8DC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderChatBody(mobileEndRef)}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setIsMobileOpen((prev) => {
              const next = !prev
              if (next) setMobileUnread(0)
              return next
            })
          }}
          className="relative flex min-h-[44px] items-center gap-2 rounded-full border border-teal-400 bg-teal-600 px-4 py-2 text-xs font-extrabold text-white shadow-lg transition active:scale-95"
        >
          <MessageSquare className="h-4 w-4 shrink-0" />
          <span>Chat trận đấu</span>
          {mobileUnread > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-black text-white ring-2 ring-white">
              {mobileUnread}
            </span>
          )}
        </button>
      </div>
    </>
  )
}
