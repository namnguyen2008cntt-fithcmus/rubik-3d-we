import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { CubeSize } from './cube'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? ''
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? ''

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

/**
 * Khởi tạo an toàn Supabase Client:
 * Nếu thiếu biến môi trường hoặc chưa đăng nhập, ứng dụng vẫn chạy mượt ở chế độ Khách (Guest Mode), tuyệt đối không trắng trang.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export interface PlayerProfile {
  id: string
  displayName: string
  avatarUrl: string | null
  level: number
  xp: number
  currentLevelProgressPct: number
  xpIntoLevel: number
  xpNeededForNextLevel: number
}

export interface SubmitScoreReward {
  xpEarned: number
  baseXp: number
  isNewPb: boolean
  isNewSr: boolean
  newLevel: number
  newTotalXp: number
  leveledUp: boolean
}

export interface RubikLeaderboardEntry {
  id: string
  userId: string
  displayName: string
  avatarUrl: string | null
  level: number
  timeMs: number
  moveCount: number | null
  scramble: string | null
  createdAt: string
}

export interface XpLeaderboardEntry {
  userId: string
  displayName: string
  avatarUrl: string | null
  level: number
  xp: number
}

export const RUBIK_BASE_XP: Record<CubeSize, number> = {
  2: 15,
  3: 30,
  4: 70,
}

/**
 * Tính toán Level và thanh tiến độ XP mượt mà (mỗi Level cần 100 * level XP hoặc đồng bộ trực tiếp cột level từ DB)
 */
export function computeLevelProgress(totalXp: number, dbLevel?: number | null): {
  level: number
  xpIntoLevel: number
  xpNeededForNextLevel: number
  progressPct: number
} {
  const safeXp = Math.max(0, Math.floor(totalXp))

  // Nếu DB truyền sẵn level (phổ biến: level = floor(xp / 100) + 1 hoặc bậc thang tăng dần)
  // Kiểm tra công thức bậc 100 XP/level chuẩn hoặc bậc tăng dần để thanh % luôn nằm trong [0, 100]
  if (typeof dbLevel === 'number' && dbLevel >= 1) {
    const linearStart = (dbLevel - 1) * 100
    const linearNext = dbLevel * 100
    if (safeXp >= linearStart && safeXp < linearNext) {
      const into = safeXp - linearStart
      return {
        level: dbLevel,
        xpIntoLevel: into,
        xpNeededForNextLevel: 100,
        progressPct: Math.min(100, Math.max(0, Math.round((into / 100) * 100))),
      }
    }

    const quadStart = (dbLevel - 1) * (dbLevel - 1) * 100
    const quadNext = dbLevel * dbLevel * 100
    if (safeXp >= quadStart && safeXp < quadNext && quadNext > quadStart) {
      const into = safeXp - quadStart
      const span = quadNext - quadStart
      return {
        level: dbLevel,
        xpIntoLevel: into,
        xpNeededForNextLevel: span,
        progressPct: Math.min(100, Math.max(0, Math.round((into / span) * 100))),
      }
    }
  }

  // Công thức mặc định mỗi 100 XP lên 1 cấp nếu vượt khung hoặc chưa có dbLevel
  const computedLevel = Math.floor(safeXp / 100) + 1
  const finalLevel = typeof dbLevel === 'number' && dbLevel >= 1 ? dbLevel : computedLevel
  const into = safeXp % 100
  return {
    level: finalLevel,
    xpIntoLevel: into,
    xpNeededForNextLevel: 100,
    progressPct: Math.min(100, Math.max(0, into)),
  }
}

export function normalizeProfileRow(
  row: Record<string, unknown> | null,
  fallbackUser?: User | null,
): PlayerProfile {
  const meta = (fallbackUser?.user_metadata ?? {}) as Record<string, unknown>
  const id = String(row?.id ?? fallbackUser?.id ?? '')

  const rawName =
    (row?.display_name as string | undefined) ||
    (row?.full_name as string | undefined) ||
    (row?.username as string | undefined) ||
    (row?.name as string | undefined) ||
    (meta.full_name as string | undefined) ||
    (meta.name as string | undefined) ||
    fallbackUser?.email?.split('@')[0] ||
    'Người chơi'

  const rawAvatar =
    (row?.avatar_url as string | undefined) ||
    (row?.picture as string | undefined) ||
    (meta.avatar_url as string | undefined) ||
    (meta.picture as string | undefined) ||
    null

  const rawXp = Number(row?.total_xp ?? row?.xp ?? 0)
  const xp = Number.isFinite(rawXp) ? Math.max(0, rawXp) : 0
  const rawDbLevel = row?.level !== undefined && row?.level !== null ? Number(row.level) : null

  const prog = computeLevelProgress(xp, Number.isFinite(rawDbLevel) ? rawDbLevel : null)

  return {
    id,
    displayName: rawName,
    avatarUrl: rawAvatar,
    level: prog.level,
    xp,
    currentLevelProgressPct: prog.progressPct,
    xpIntoLevel: prog.xpIntoLevel,
    xpNeededForNextLevel: prog.xpNeededForNextLevel,
  }
}

export async function fetchPlayerProfile(user: User): Promise<PlayerProfile> {
  if (!supabase) {
    return normalizeProfileRow(null, user)
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle()

    if (error || !data) {
      return normalizeProfileRow(null, user)
    }

    return normalizeProfileRow(data as Record<string, unknown>, user)
  } catch {
    return normalizeProfileRow(null, user)
  }
}

/**
 * Gửi điểm giải Rubik Freeplay lên Supabase thông qua RPC `submit_score`
 */
export async function submitRubikFreeplayScore(params: {
  user: User
  prevProfile: PlayerProfile | null
  cubeSize: CubeSize
  timeMs: number
  moveCount: number
  scramble: string
}): Promise<{ reward: SubmitScoreReward; updatedProfile: PlayerProfile } | null> {
  if (!supabase) return null

  const { user, prevProfile, cubeSize, timeMs, moveCount, scramble } = params
  const baseXp = RUBIK_BASE_XP[cubeSize]
  const modeLabel = `${cubeSize}x${cubeSize}`

  const { data, error } = await supabase.rpc('submit_score', {
    p_game_id: 'rubik',
    p_mode: modeLabel,
    p_score_value: Math.round(timeMs),
    p_sort_order: 'asc',
    p_base_xp: baseXp,
    p_metadata: {
      move_count: moveCount,
      scramble,
    },
  })

  if (error) {
    console.warn('[Supabase submit_score error]:', error.message)
    return null
  }

  // Luôn tải lại profile mới nhất để cập nhật ngay Level & XP trên Global Navbar
  const updatedProfile = await fetchPlayerProfile(user)

  const payloadRaw = Array.isArray(data) ? data[0] : data
  const payload =
    payloadRaw && typeof payloadRaw === 'object'
      ? (payloadRaw as Record<string, unknown>)
      : {}

  const prevXp = prevProfile?.xp ?? 0
  const prevLevel = prevProfile?.level ?? 1
  const xpDiff = Math.max(0, updatedProfile.xp - prevXp)

  const rpcXp = Number(
    payload.xp_earned ??
      payload.xp_gained ??
      payload.awarded_xp ??
      payload.total_xp_earned ??
      (xpDiff > 0 ? xpDiff : baseXp),
  )

  const xpEarned = Number.isFinite(rpcXp) && rpcXp > 0 ? rpcXp : baseXp

  const explicitSr = Boolean(
    payload.is_sr ??
      payload.is_new_sr ??
      payload.new_sr ??
      payload.is_server_record ??
      payload.broke_sr,
  )
  const explicitPb = Boolean(
    payload.is_pb ?? payload.is_new_pb ?? payload.new_pb ?? payload.broke_pb,
  )

  // Suy luận dự phòng từ mức thưởng XP nếu RPC chỉ trả về tổng XP nhận được (+250 cho SR, +50 cho PB)
  const inferredSr = explicitSr || xpEarned >= baseXp + 250
  const inferredPb = explicitPb || (!inferredSr && xpEarned >= baseXp + 50) || xpEarned >= baseXp + 300

  return {
    updatedProfile,
    reward: {
      xpEarned,
      baseXp,
      isNewPb: inferredPb,
      isNewSr: inferredSr,
      newLevel: updatedProfile.level,
      newTotalXp: updatedProfile.xp,
      leveledUp: updatedProfile.level > prevLevel,
    },
  }
}

/**
 * Lấy Top 20 người chơi có thời gian giải Rubik nhanh nhất theo từng chế độ (2x2 | 3x3 | 4x4)
 */
export async function fetchRubikLeaderboard(
  cubeSize: CubeSize,
): Promise<RubikLeaderboardEntry[]> {
  if (!supabase) return []

  const modeVariants = [`${cubeSize}x${cubeSize}`, String(cubeSize)]

  const { data: scoreRows, error } = await supabase
    .from('game_scores')
    .select('*')
    .eq('game_id', 'rubik')
    .in('mode', modeVariants)
    .order('score_value', { ascending: true })
    .limit(100)

  if (error || !scoreRows || scoreRows.length === 0) {
    return []
  }

  // Lọc giữ thành tích tốt nhất (nhanh nhất) cho mỗi người chơi, lấy đúng Top 20
  const bestByUser = new Map<string, Record<string, unknown>>()
  for (const raw of scoreRows as Array<Record<string, unknown>>) {
    const uid = String(raw.user_id ?? '')
    if (!uid) continue
    if (!bestByUser.has(uid)) {
      bestByUser.set(uid, raw)
      if (bestByUser.size >= 20) break
    }
  }

  const topRows = Array.from(bestByUser.values())
  const userIds = topRows.map((r) => String(r.user_id))

  const profileMap = new Map<string, PlayerProfile>()
  if (userIds.length > 0) {
    const { data: profRows } = await supabase
      .from('profiles')
      .select('*')
      .in('id', userIds)

    if (profRows) {
      for (const p of profRows as Array<Record<string, unknown>>) {
        const norm = normalizeProfileRow(p, null)
        profileMap.set(norm.id, norm)
      }
    }
  }

  return topRows.map((row, idx) => {
    const uid = String(row.user_id ?? '')
    const prof = profileMap.get(uid)
    const meta =
      row.metadata && typeof row.metadata === 'object'
        ? (row.metadata as Record<string, unknown>)
        : {}

    const moveCountRaw = meta.move_count ?? meta.moveCount
    const moveCount =
      moveCountRaw !== undefined && moveCountRaw !== null ? Number(moveCountRaw) : null

    return {
      id: String(row.id ?? `${uid}-${idx}`),
      userId: uid,
      displayName: prof?.displayName ?? 'Người chơi ẩn danh',
      avatarUrl: prof?.avatarUrl ?? null,
      level: prof?.level ?? 1,
      timeMs: Number(row.score_value ?? row.time_ms ?? 0),
      moveCount: Number.isFinite(moveCount) ? moveCount : null,
      scramble: typeof meta.scramble === 'string' ? meta.scramble : null,
      createdAt: String(row.created_at ?? ''),
    }
  })
}

/**
 * Lấy Top 20 Cao Thủ Server có Tổng XP cao nhất từ bảng `profiles`
 */
export async function fetchTopXpLeaderboard(): Promise<XpLeaderboardEntry[]> {
  if (!supabase) return []

  const { data, error } = await supabase.from('profiles').select('*').limit(100)
  if (error || !data) return []

  const normalized = (data as Array<Record<string, unknown>>).map((row) =>
    normalizeProfileRow(row, null),
  )

  normalized.sort((a, b) => b.xp - a.xp)

  return normalized.slice(0, 20).map((p) => ({
    userId: p.id,
    displayName: p.displayName,
    avatarUrl: p.avatarUrl,
    level: p.level,
    xp: p.xp,
  }))
}
