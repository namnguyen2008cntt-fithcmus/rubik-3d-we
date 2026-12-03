import type { User } from '@supabase/supabase-js'
import { fetchPlayerProfile, normalizeProfileRow, supabase } from './supabase'
import type { PlayerProfile } from './supabase'

export const NAME_CHANGE_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000 // 3 ngày (72 giờ)
export const MIN_DISPLAY_NAME_LENGTH = 2
export const MAX_DISPLAY_NAME_LENGTH = 24
export const MAX_AVATAR_FILE_BYTES = 2 * 1024 * 1024 // Tối đa 2MB
export const AVATAR_TARGET_SIZE_PX = 256

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
])

export interface PresetGameAvatar {
  id: string
  label: string
  subtitle: string
  url: string
}

export interface NameCooldownState {
  canChangeName: boolean
  remainingMs: number
  unlockAtIso: string | null
  formattedRemaining: string
  formattedUnlockDate: string | null
}

export interface PreparedAvatarUpload {
  blob: Blob
  previewUrl: string
  mimeType: string
}

export interface UpdatePlayerProfileResult {
  ok: boolean
  reason: 'ok' | 'name_cooldown' | 'invalid_name' | 'error'
  errorMessage: string | null
  unlockAtIso: string | null
  updatedProfile: PlayerProfile | null
}

function encodeSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`
}

/**
 * Bộ sưu tập 10 Avatar Game có sẵn mang phong cách Trắng Be ấm áp của GamehubChildren
 * (Dùng SVG data URL nội tuyến siêu nhẹ, sắc nét ở mọi kích thước và không phụ thuộc mạng ngoài)
 */
export const PRESET_GAME_AVATARS: PresetGameAvatar[] = [
  {
    id: 'rubik-master',
    label: 'Khối Rubik',
    subtitle: 'Tốc độ 3×3',
    url: encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <defs>
          <linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FEF3C7"/>
            <stop offset="100%" stop-color="#FDE68A"/>
          </linearGradient>
        </defs>
        <rect width="256" height="256" rx="48" fill="url(#bg1)"/>
        <rect x="44" y="44" width="168" height="168" rx="26" fill="#292524"/>
        <rect x="54" y="54" width="46" height="46" rx="8" fill="#EF4444"/>
        <rect x="105" y="54" width="46" height="46" rx="8" fill="#F59E0B"/>
        <rect x="156" y="54" width="46" height="46" rx="8" fill="#10B981"/>
        <rect x="54" y="105" width="46" height="46" rx="8" fill="#3B82F6"/>
        <rect x="105" y="105" width="46" height="46" rx="8" fill="#FFFDF9"/>
        <rect x="156" y="105" width="46" height="46" rx="8" fill="#F59E0B"/>
        <rect x="54" y="156" width="46" height="46" rx="8" fill="#10B981"/>
        <rect x="105" y="156" width="46" height="46" rx="8" fill="#EF4444"/>
        <rect x="156" y="156" width="46" height="46" rx="8" fill="#3B82F6"/>
        <circle cx="128" cy="128" r="10" fill="#D97706"/>
      </svg>
    `),
  },
  {
    id: 'caro-strategist',
    label: 'Kỳ Thủ Caro',
    subtitle: 'Đấu trí X/O',
    url: encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" rx="48" fill="#CCFBF1"/>
        <rect x="36" y="36" width="184" height="184" rx="28" fill="#FFFDF9" stroke="#0D9488" stroke-width="6"/>
        <line x1="128" y1="48" x2="128" y2="208" stroke="#E6DFD3" stroke-width="5"/>
        <line x1="48" y1="128" x2="208" y2="128" stroke="#E6DFD3" stroke-width="5"/>
        <g stroke="#D97706" stroke-width="11" stroke-linecap="round">
          <line x1="66" y1="66" x2="106" y2="106"/>
          <line x1="106" y1="66" x2="66" y2="106"/>
          <line x1="150" y1="150" x2="190" y2="190"/>
          <line x1="190" y1="150" x2="150" y2="190"/>
        </g>
        <circle cx="170" cy="86" r="21" fill="none" stroke="#0D9488" stroke-width="11"/>
        <circle cx="86" cy="170" r="21" fill="none" stroke="#0D9488" stroke-width="11"/>
      </svg>
    `),
  },
  {
    id: 'sudoku-sage',
    label: 'Bậc Thầy Số',
    subtitle: 'Sudoku 9×9',
    url: encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" rx="48" fill="#F5EFE6"/>
        <rect x="38" y="38" width="180" height="180" rx="26" fill="#FFFDF9" stroke="#44403C" stroke-width="7"/>
        <line x1="98" y1="42" x2="98" y2="214" stroke="#D6CEBF" stroke-width="4"/>
        <line x1="158" y1="42" x2="158" y2="214" stroke="#D6CEBF" stroke-width="4"/>
        <line x1="42" y1="98" x2="214" y2="98" stroke="#D6CEBF" stroke-width="4"/>
        <line x1="42" y1="158" x2="214" y2="158" stroke="#D6CEBF" stroke-width="4"/>
        <text x="68" y="82" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="34" fill="#D97706">9</text>
        <text x="128" y="141" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="36" fill="#0D9488">5</text>
        <text x="188" y="200" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="34" fill="#292524">1</text>
        <circle cx="188" cy="68" r="14" fill="#FEF3C7" stroke="#F59E0B" stroke-width="4"/>
        <circle cx="68" cy="188" r="14" fill="#CCFBF1" stroke="#14B8A6" stroke-width="4"/>
      </svg>
    `),
  },
  {
    id: 'fox-clever',
    label: 'Cáo Thông Thái',
    subtitle: 'Linh vật trí tuệ',
    url: encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" rx="48" fill="#FFEDD5"/>
        <polygon points="56,118 76,42 118,92" fill="#EA580C"/>
        <polygon points="200,118 180,42 138,92" fill="#EA580C"/>
        <polygon points="70,106 80,60 108,92" fill="#FED7AA"/>
        <polygon points="186,106 176,60 148,92" fill="#FED7AA"/>
        <ellipse cx="128" cy="144" rx="72" ry="64" fill="#F97316"/>
        <path d="M64 148 Q98 206 128 206 Q158 206 192 148 Q160 136 128 164 Q96 136 64 148 Z" fill="#FFFDF9"/>
        <circle cx="100" cy="134" r="16" fill="#FFFDF9" stroke="#292524" stroke-width="5"/>
        <circle cx="156" cy="134" r="16" fill="#FFFDF9" stroke="#292524" stroke-width="5"/>
        <line x1="116" y1="134" x2="140" y2="134" stroke="#292524" stroke-width="5"/>
        <circle cx="100" cy="134" r="6" fill="#292524"/>
        <circle cx="156" cy="134" r="6" fill="#292524"/>
        <ellipse cx="128" cy="166" rx="10" ry="7" fill="#292524"/>
      </svg>
    `),
  },
  {
    id: 'cat-crown',
    label: 'Mèo Vương Miện',
    subtitle: 'Quán quân nhí',
    url: encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" rx="48" fill="#FEF9C3"/>
        <polygon points="62,126 76,64 118,98" fill="#F59E0B"/>
        <polygon points="194,126 180,64 138,98" fill="#F59E0B"/>
        <ellipse cx="128" cy="148" rx="68" ry="60" fill="#FFFBEB" stroke="#D97706" stroke-width="6"/>
        <polygon points="92,76 106,44 128,64 150,44 164,76" fill="#FBBF24" stroke="#B45309" stroke-width="5" stroke-linejoin="round"/>
        <circle cx="102" cy="142" r="8" fill="#292524"/>
        <circle cx="154" cy="142" r="8" fill="#292524"/>
        <ellipse cx="84" cy="158" rx="10" ry="6" fill="#FDBA74"/>
        <ellipse cx="172" cy="158" rx="10" ry="6" fill="#FDBA74"/>
        <polygon points="122,154 134,154 128,162" fill="#EA580C"/>
        <path d="M116 168 Q128 178 140 168" fill="none" stroke="#292524" stroke-width="4" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'panda-calm',
    label: 'Gấu Trúc Ngọc',
    subtitle: 'Điềm tĩnh & chuẩn xác',
    url: encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" rx="48" fill="#D1FAE5"/>
        <circle cx="74" cy="78" r="24" fill="#292524"/>
        <circle cx="182" cy="78" r="24" fill="#292524"/>
        <ellipse cx="128" cy="142" rx="70" ry="64" fill="#FFFDF9" stroke="#292524" stroke-width="6"/>
        <ellipse cx="98" cy="136" rx="18" ry="22" transform="rotate(-14 98 136)" fill="#292524"/>
        <ellipse cx="158" cy="136" rx="18" ry="22" transform="rotate(14 158 136)" fill="#292524"/>
        <circle cx="100" cy="134" r="6" fill="#FFFDF9"/>
        <circle cx="156" cy="134" r="6" fill="#FFFDF9"/>
        <ellipse cx="128" cy="160" rx="10" ry="7" fill="#292524"/>
        <path d="M116 173 Q128 183 140 173" fill="none" stroke="#292524" stroke-width="4" stroke-linecap="round"/>
        <circle cx="80" cy="162" r="9" fill="#FBCFE8"/>
        <circle cx="176" cy="162" r="9" fill="#FBCFE8"/>
      </svg>
    `),
  },
  {
    id: 'owl-scholar',
    label: 'Cú Học Giả',
    subtitle: 'Siêu trí nhớ',
    url: encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" rx="48" fill="#E0F2FE"/>
        <ellipse cx="128" cy="152" rx="68" ry="64" fill="#0284C7"/>
        <ellipse cx="128" cy="168" rx="46" ry="38" fill="#FEF3C7"/>
        <circle cx="100" cy="126" r="24" fill="#FFFDF9" stroke="#0369A1" stroke-width="5"/>
        <circle cx="156" cy="126" r="24" fill="#FFFDF9" stroke="#0369A1" stroke-width="5"/>
        <circle cx="100" cy="126" r="9" fill="#292524"/>
        <circle cx="156" cy="126" r="9" fill="#292524"/>
        <polygon points="118,140 138,140 128,158" fill="#F59E0B"/>
        <polygon points="128,44 68,70 128,94 188,70" fill="#292524"/>
        <line x1="180" y1="72" x2="188" y2="104" stroke="#FBBF24" stroke-width="5" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'bunny-flash',
    label: 'Thỏ Tia Chớp',
    subtitle: 'Phá kỷ lục PB',
    url: encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" rx="48" fill="#FCE7F3"/>
        <rect x="82" y="32" width="32" height="86" rx="16" fill="#FFFDF9" stroke="#DB2777" stroke-width="5"/>
        <rect x="142" y="32" width="32" height="86" rx="16" fill="#FFFDF9" stroke="#DB2777" stroke-width="5"/>
        <rect x="91" y="46" width="14" height="54" rx="7" fill="#FBCFE8"/>
        <rect x="151" y="46" width="14" height="54" rx="7" fill="#FBCFE8"/>
        <ellipse cx="128" cy="156" rx="64" ry="56" fill="#FFFDF9" stroke="#DB2777" stroke-width="5"/>
        <circle cx="104" cy="148" r="7" fill="#292524"/>
        <circle cx="152" cy="148" r="7" fill="#292524"/>
        <ellipse cx="86" cy="164" rx="10" ry="6" fill="#F9A8D4"/>
        <ellipse cx="170" cy="164" rx="10" ry="6" fill="#F9A8D4"/>
        <polygon points="128,112 118,130 128,130 122,146 138,126 128,126" fill="#F59E0B"/>
        <path d="M118 168 Q128 176 138 168" fill="none" stroke="#292524" stroke-width="4" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'shiba-sunny',
    label: 'Cún Shiba',
    subtitle: 'Người bạn đồng hành',
    url: encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" rx="48" fill="#FEF3C7"/>
        <polygon points="58,118 72,52 116,90" fill="#D97706"/>
        <polygon points="198,118 184,52 140,90" fill="#D97706"/>
        <ellipse cx="128" cy="146" rx="70" ry="62" fill="#F59E0B"/>
        <ellipse cx="128" cy="166" rx="48" ry="38" fill="#FFFDF9"/>
        <circle cx="104" cy="120" r="6" fill="#FFFDF9"/>
        <circle cx="152" cy="120" r="6" fill="#FFFDF9"/>
        <circle cx="102" cy="138" r="7" fill="#292524"/>
        <circle cx="154" cy="138" r="7" fill="#292524"/>
        <ellipse cx="128" cy="156" rx="10" ry="7" fill="#292524"/>
        <path d="M114 168 Q128 182 142 168" fill="none" stroke="#292524" stroke-width="4" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'robo-buddy',
    label: 'Robot Trí Tuệ',
    subtitle: 'Tư duy logic',
    url: encodeSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" rx="48" fill="#CCFBF1"/>
        <line x1="128" y1="36" x2="128" y2="68" stroke="#0F766E" stroke-width="8" stroke-linecap="round"/>
        <circle cx="128" cy="34" r="12" fill="#F59E0B"/>
        <rect x="54" y="68" width="148" height="132" rx="32" fill="#FFFDF9" stroke="#0D9488" stroke-width="7"/>
        <rect x="74" y="96" width="108" height="50" rx="16" fill="#134E4A"/>
        <circle cx="104" cy="121" r="11" fill="#5EEAD4"/>
        <circle cx="152" cy="121" r="11" fill="#5EEAD4"/>
        <rect x="98" y="164" width="60" height="12" rx="6" fill="#F59E0B"/>
        <rect x="38" y="114" width="16" height="40" rx="8" fill="#0D9488"/>
        <rect x="202" y="114" width="16" height="40" rx="8" fill="#0D9488"/>
      </svg>
    `),
  },
]

export function sanitizeDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

export function validateDisplayName(raw: string): string | null {
  const cleaned = sanitizeDisplayName(raw)
  if (cleaned.length < MIN_DISPLAY_NAME_LENGTH) {
    return `Tên hiển thị cần có ít nhất ${MIN_DISPLAY_NAME_LENGTH} ký tự.`
  }
  if (cleaned.length > MAX_DISPLAY_NAME_LENGTH) {
    return `Tên hiển thị tối đa ${MAX_DISPLAY_NAME_LENGTH} ký tự.`
  }
  return null
}

export function formatRemainingCooldownVi(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000))
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60

  if (days > 0) {
    return `${days} ngày ${hours} giờ ${minutes} phút`
  }
  if (hours > 0) {
    return `${hours} giờ ${minutes} phút`
  }
  if (minutes > 0) {
    return `${minutes} phút ${seconds} giây`
  }
  return `${seconds} giây`
}

export function formatUnlockDateVi(iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const timePart = d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const datePart = d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  return `${timePart} ngày ${datePart}`
}

export function getNameCooldownState(
  lastNameChangeAt: string | null | undefined,
  nowMs: number = Date.now(),
): NameCooldownState {
  if (!lastNameChangeAt) {
    return {
      canChangeName: true,
      remainingMs: 0,
      unlockAtIso: null,
      formattedRemaining: '',
      formattedUnlockDate: null,
    }
  }

  const lastMs = new Date(lastNameChangeAt).getTime()
  if (Number.isNaN(lastMs)) {
    return {
      canChangeName: true,
      remainingMs: 0,
      unlockAtIso: null,
      formattedRemaining: '',
      formattedUnlockDate: null,
    }
  }

  const unlockMs = lastMs + NAME_CHANGE_COOLDOWN_MS
  const remainingMs = Math.max(0, unlockMs - nowMs)

  if (remainingMs <= 0) {
    return {
      canChangeName: true,
      remainingMs: 0,
      unlockAtIso: null,
      formattedRemaining: '',
      formattedUnlockDate: null,
    }
  }

  const unlockAtIso = new Date(unlockMs).toISOString()
  return {
    canChangeName: false,
    remainingMs,
    unlockAtIso,
    formattedRemaining: formatRemainingCooldownVi(remainingMs),
    formattedUnlockDate: formatUnlockDateVi(unlockAtIso),
  }
}

/**
 * Lấy đường dẫn ảnh đại diện Google gốc từ tài khoản OAuth của người dùng
 */
export function getGoogleOriginalAvatarUrl(user: User | null | undefined): string | null {
  if (!user) return null

  const googleIdentity = user.identities?.find((id) => id.provider === 'google')
  const idData = (googleIdentity?.identity_data ?? {}) as Record<string, unknown>
  const fromIdentity =
    (typeof idData.avatar_url === 'string' && idData.avatar_url.trim()) ||
    (typeof idData.picture === 'string' && idData.picture.trim()) ||
    null

  if (fromIdentity) return fromIdentity

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>
  const fromMeta =
    (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
    (typeof meta.picture === 'string' && meta.picture.trim()) ||
    null

  return fromMeta
}

/**
 * Đọc file ảnh từ thiết bị (JPG, PNG, WEBP, GIF <= 2MB) và nén/resize vuông 256×256px dạng WebP qua Canvas
 */
export async function prepareAvatarImageFile(file: File): Promise<PreparedAvatarUpload> {
  const lowerName = file.name.toLowerCase()
  const hasAllowedExt = /\.(jpe?g|png|webp|gif)$/.test(lowerName)
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase()) && !hasAllowedExt) {
    throw new Error('Chỉ hỗ trợ ảnh định dạng JPG, PNG, WEBP hoặc GIF.')
  }

  if (file.size > MAX_AVATAR_FILE_BYTES) {
    throw new Error('Dung lượng ảnh tối đa là 2MB. Vui lòng chọn ảnh nhẹ hơn nhé!')
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh đã chọn.'))
      el.src = objectUrl
    })

    const canvas = document.createElement('canvas')
    canvas.width = AVATAR_TARGET_SIZE_PX
    canvas.height = AVATAR_TARGET_SIZE_PX

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý ảnh Canvas.')
    }

    // Nền trắng ngà ấm áp cho các ảnh PNG/GIF trong suốt
    ctx.fillStyle = '#FFFDF9'
    ctx.fillRect(0, 0, AVATAR_TARGET_SIZE_PX, AVATAR_TARGET_SIZE_PX)

    // Cắt vuông chính giữa (center-crop) để không làm méo tỷ lệ khuôn mặt / hình minh họa
    const srcW = Math.max(1, img.naturalWidth || img.width)
    const srcH = Math.max(1, img.naturalHeight || img.height)
    const side = Math.min(srcW, srcH)
    const sx = Math.floor((srcW - side) / 2)
    const sy = Math.floor((srcH - side) / 2)

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(
      img,
      sx,
      sy,
      side,
      side,
      0,
      0,
      AVATAR_TARGET_SIZE_PX,
      AVATAR_TARGET_SIZE_PX,
    )

    const webpBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.86)
    })

    const finalBlob =
      webpBlob ??
      (await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), 'image/png')
      }))

    if (!finalBlob) {
      throw new Error('Không thể nén ảnh đại diện. Vui lòng thử ảnh khác.')
    }

    const mimeType = finalBlob.type || 'image/webp'
    const previewUrl = canvas.toDataURL(mimeType, 0.86)

    return {
      blob: finalBlob,
      previewUrl,
      mimeType,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/**
 * Tải ảnh 256×256 đã nén lên Supabase Storage bucket `avatars` tại `${user.id}/avatar-${Date.now()}.webp`
 * kèm tham số `?t=${Date.now()}` để tránh trình duyệt lưu cache ảnh cũ.
 */
export async function uploadAvatarBlobToStorage(
  userId: string,
  blob: Blob,
  mimeType: string = 'image/webp',
): Promise<string> {
  if (!supabase) {
    throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.')
  }

  const nowTs = Date.now()
  const filePath = `${userId}/avatar-${nowTs}.webp`
  const { error: uploadErr } = await supabase.storage.from('avatars').upload(filePath, blob, {
    contentType: mimeType,
    cacheControl: '3600',
    upsert: true,
  })

  if (uploadErr) {
    throw new Error(
      `Không thể tải ảnh đại diện lên kho lưu trữ (bucket avatars): ${uploadErr.message}`,
    )
  }

  const { data } = supabase.storage.from('avatars').getPublicUrl(filePath)
  if (!data?.publicUrl) {
    throw new Error('Không lấy được đường dẫn công khai (publicUrl) sau khi tải ảnh lên.')
  }

  const separator = data.publicUrl.includes('?') ? '&' : '?'
  return `${data.publicUrl}${separator}t=${Date.now()}`
}

function parseRpcPayload(raw: unknown): Record<string, unknown> {
  const item = Array.isArray(raw) ? raw[0] : raw
  if (typeof item === 'boolean') {
    return { success: item }
  }
  if (typeof item === 'string') {
    const trimmed = item.trim()
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed) as unknown
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>
        }
      } catch {
        return { message: trimmed }
      }
    }
    return trimmed ? { message: trimmed } : {}
  }
  if (item && typeof item === 'object') {
    return item as Record<string, unknown>
  }
  return {}
}

function resolveCooldownUnlockIso(
  payload: Record<string, unknown>,
  fallbackLastNameChangeAt: string | null | undefined,
): string | null {
  const directIso =
    payload.next_change_at ??
    payload.unlock_at ??
    payload.available_at ??
    payload.can_change_at ??
    payload.cooldown_until
  if (typeof directIso === 'string' && directIso.trim()) {
    const parsed = new Date(directIso)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }

  const remSec = Number(
    payload.remaining_seconds ??
      payload.retry_after_seconds ??
      payload.seconds_left ??
      NaN,
  )
  if (Number.isFinite(remSec) && remSec > 0) {
    return new Date(Date.now() + remSec * 1000).toISOString()
  }

  const lastRaw =
    (typeof payload.last_name_change_at === 'string' && payload.last_name_change_at) ||
    fallbackLastNameChangeAt ||
    null
  if (lastRaw) {
    const parsedLast = new Date(lastRaw)
    if (!Number.isNaN(parsedLast.getTime())) {
      return new Date(parsedLast.getTime() + NAME_CHANGE_COOLDOWN_MS).toISOString()
    }
  }

  return null
}

/**
 * Gọi RPC `update_player_profile(p_new_name, p_avatar_url)` và đồng bộ tức thì hồ sơ mới nhất từ `profiles`
 */
export async function updatePlayerProfileRpc(params: {
  user: User
  currentProfile: PlayerProfile
  newNameInput: string
  newAvatarUrl: string | null
}): Promise<UpdatePlayerProfileResult> {
  if (!supabase) {
    return {
      ok: false,
      reason: 'error',
      errorMessage: 'Chưa cấu hình kết nối Supabase.',
      unlockAtIso: null,
      updatedProfile: null,
    }
  }

  const { user, currentProfile, newNameInput, newAvatarUrl } = params
  const cleanedNewName = sanitizeDisplayName(newNameInput)
  const cleanedCurrentName = sanitizeDisplayName(currentProfile.displayName)
  const isNameChanged = cleanedNewName !== cleanedCurrentName

  if (isNameChanged) {
    const validationErr = validateDisplayName(cleanedNewName)
    if (validationErr) {
      return {
        ok: false,
        reason: 'invalid_name',
        errorMessage: validationErr,
        unlockAtIso: null,
        updatedProfile: null,
      }
    }
  }

  const invokeRpc = async (nameArg: string | null) => {
    return supabase!.rpc('update_player_profile', {
      p_new_name: nameArg,
      p_avatar_url: newAvatarUrl,
    })
  }

  // Luôn gọi trực tiếp `update_player_profile` với `p_new_name` đã chuẩn hóa và `p_avatar_url`.
  // Trường hợp người chơi KHÔNG sửa tên (chỉ đổi ảnh đại diện khi đang trong thời gian chờ 3 ngày)
  // mà hàm SQL kiểm tra `p_new_name IS NOT NULL` báo `name_cooldown`, tự động thử lại với `p_new_name: null`.
  const primaryNameArg = isNameChanged ? cleanedNewName : cleanedCurrentName
  let rpcRes = await invokeRpc(primaryNameArg)

  if (!isNameChanged) {
    const firstPayload = parseRpcPayload(rpcRes.data)
    const firstReason = String(
      firstPayload.reason ?? firstPayload.error_code ?? firstPayload.code ?? '',
    )
      .trim()
      .toLowerCase()
    const firstErrLower = (rpcRes.error?.message ?? '').toLowerCase()
    if (firstReason === 'name_cooldown' || firstErrLower.includes('name_cooldown')) {
      rpcRes = await invokeRpc(null)
    }
  }

  const payload = parseRpcPayload(rpcRes.data)
  const rawReason = String(
    payload.reason ?? payload.error_code ?? payload.code ?? '',
  )
    .trim()
    .toLowerCase()
  const rawStatus = String(payload.status ?? '').trim().toLowerCase()
  const errMsgLower = (rpcRes.error?.message ?? '').toLowerCase()

  if (rawReason === 'name_cooldown' || errMsgLower.includes('name_cooldown')) {
    const unlockIso = resolveCooldownUnlockIso(payload, currentProfile.lastNameChangeAt)
    const remMs = unlockIso ? Math.max(0, new Date(unlockIso).getTime() - Date.now()) : 0
    const remLabel = remMs > 0 ? formatRemainingCooldownVi(remMs) : 'ít phút'
    const dateLabel = formatUnlockDateVi(unlockIso)

    return {
      ok: false,
      reason: 'name_cooldown',
      unlockAtIso: unlockIso,
      errorMessage: dateLabel
        ? `Chưa đủ 3 ngày kể từ lần đổi tên trước. Bạn có thể đổi tên lại sau ${remLabel} (vào lúc ${dateLabel}).`
        : `Chưa đủ 3 ngày kể từ lần đổi tên trước. Bạn có thể đổi tên lại sau ${remLabel}.`,
      updatedProfile: null,
    }
  }

  const isExplicitFailure =
    Boolean(rpcRes.error) ||
    rpcRes.data === false ||
    payload.success === false ||
    payload.ok === false ||
    rawStatus === 'error' ||
    rawStatus === 'failed' ||
    Boolean(typeof payload.error === 'string' && payload.error.trim())

  if (isExplicitFailure) {
    const serverMsg =
      (typeof payload.message === 'string' && payload.message.trim()) ||
      (typeof payload.error === 'string' && payload.error.trim()) ||
      rpcRes.error?.message ||
      'Không thể lưu thay đổi hồ sơ. Vui lòng kiểm tra kết nối mạng và thử lại.'

    return {
      ok: false,
      reason: rawReason === 'invalid_name' ? 'invalid_name' : 'error',
      errorMessage: serverMsg,
      unlockAtIso: null,
      updatedProfile: null,
    }
  }

  // Tải lại dòng `profiles` mới nhất từ database để đảm bảo dữ liệu thật đã được lưu thành công
  const { data: freshRowRaw, error: fetchErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()

  if (fetchErr) {
    return {
      ok: false,
      reason: 'error',
      errorMessage: `Không thể tải lại hồ sơ sau khi lưu: ${fetchErr.message}`,
      unlockAtIso: null,
      updatedProfile: null,
    }
  }

  if (freshRowRaw && typeof freshRowRaw === 'object') {
    let latestRow = freshRowRaw as Record<string, unknown>

    // Nếu đổi tên mà chỉ 1 trong 2 cột `full_name` / `username` được RPC cập nhật, đồng bộ sang cột còn lại nếu được phép
    if (isNameChanged) {
      const syncPatch: Record<string, unknown> = {}
      if ('full_name' in latestRow && latestRow.full_name !== cleanedNewName) {
        syncPatch.full_name = cleanedNewName
      }
      if ('display_name' in latestRow && latestRow.display_name !== cleanedNewName) {
        syncPatch.display_name = cleanedNewName
      }

      if (Object.keys(syncPatch).length > 0) {
        const { data: syncedRow } = await supabase
          .from('profiles')
          .update(syncPatch)
          .eq('id', user.id)
          .select('*')
          .maybeSingle()

        if (syncedRow && typeof syncedRow === 'object') {
          latestRow = syncedRow as Record<string, unknown>
        }
      }
    }

    const normalized = normalizeProfileRow(latestRow, user)
    return {
      ok: true,
      reason: 'ok',
      errorMessage: null,
      unlockAtIso: null,
      updatedProfile: normalized,
    }
  }

  const fallbackProfile = await fetchPlayerProfile(user)
  return {
    ok: true,
    reason: 'ok',
    errorMessage: null,
    unlockAtIso: null,
    updatedProfile: fallbackProfile,
  }
}
