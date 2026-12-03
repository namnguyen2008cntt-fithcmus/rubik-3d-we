import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { CubeSize } from './cube'
import { SUDOKU_DIFFICULTIES, SUDOKU_DIFFICULTY_META } from './sudoku'
import type { SudokuDifficulty } from './sudoku'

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
  lastNameChangeAt: string | null
  level: number
  xp: number
  rubikWins: number
  caroWins: number
  sudokuSolved: number
  currentLevelProgressPct: number
  xpIntoLevel: number
  xpNeededForNextLevel: number
  createdAt: string | null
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
  rubikWins: number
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
  rubikWins: number
  caroWins: number
  sudokuSolved: number
}

export interface RubikRankLeaderboardEntry {
  userId: string
  displayName: string
  avatarUrl: string | null
  level: number
  xp: number
  rubikWins: number
}

export interface CaroRankLeaderboardEntry {
  userId: string
  displayName: string
  avatarUrl: string | null
  level: number
  xp: number
  caroWins: number
}

export interface SudokuLeaderboardEntry {
  id: string
  userId: string
  displayName: string
  avatarUrl: string | null
  level: number
  sudokuSolved: number
  timeMs: number
  difficulty: SudokuDifficulty
  createdAt: string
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

  const rawLastNameChange =
    (row?.last_name_change_at as string | undefined) ||
    (row?.name_updated_at as string | undefined) ||
    null

  const hasChangedName = Boolean(rawLastNameChange)
  const metaFullName = ((meta.full_name as string | undefined) ?? '').trim()
  const rowDisplayName = ((row?.display_name as string | undefined) ?? '').trim()
  const rowFullName = ((row?.full_name as string | undefined) ?? '').trim()
  const rowUsername = ((row?.username as string | undefined) ?? '').trim()

  // Nếu người chơi đã đổi tên in-game (`last_name_change_at != null`) mà DB chỉ cập nhật 1 trong 2 cột (`full_name` hoặc `username`),
  // ưu tiên cột đã khác với tên Google gốc để đồng bộ nhất quán trên toàn hệ thống.
  let prioritizedDbName = rowDisplayName || rowFullName || rowUsername
  if (
    hasChangedName &&
    !rowDisplayName &&
    rowFullName &&
    rowUsername &&
    rowFullName !== rowUsername &&
    metaFullName &&
    rowFullName === metaFullName
  ) {
    prioritizedDbName = rowUsername
  }

  const rawName =
    prioritizedDbName ||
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

  const createdAt =
    (row?.created_at as string | undefined) ||
    (row?.inserted_at as string | undefined) ||
    fallbackUser?.created_at ||
    null

  const rawWins = Number(row?.rubik_wins ?? 0)
  const rubikWins = Number.isFinite(rawWins) ? Math.max(0, Math.floor(rawWins)) : 0

  const rawCaroWins = Number(row?.caro_wins ?? 0)
  const caroWins = Number.isFinite(rawCaroWins) ? Math.max(0, Math.floor(rawCaroWins)) : 0

  const rawSudokuSolved = Number(row?.sudoku_solved ?? 0)
  const sudokuSolved = Number.isFinite(rawSudokuSolved)
    ? Math.max(0, Math.floor(rawSudokuSolved))
    : 0

  return {
    id,
    displayName: rawName,
    avatarUrl: rawAvatar,
    lastNameChangeAt: rawLastNameChange,
    level: prog.level,
    xp,
    rubikWins,
    caroWins,
    sudokuSolved,
    currentLevelProgressPct: prog.progressPct,
    xpIntoLevel: prog.xpIntoLevel,
    xpNeededForNextLevel: prog.xpNeededForNextLevel,
    createdAt,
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
      rubikWins: prof?.rubikWins ?? 0,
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
    rubikWins: p.rubikWins,
    caroWins: p.caroWins,
    sudokuSolved: p.sudokuSolved,
  }))
}

/**
 * Truy vấn Kỷ lục Server (SR, `hints_used = 0`) và Kỷ lục Cá nhân (PB) hiện tại của một độ khó Sudoku
 */
export async function fetchSudokuModeRecords(
  difficulty: SudokuDifficulty,
  userId?: string | null,
): Promise<{
  srTimeMs: number | null
  userPbTimeMs: number | null
}> {
  if (!supabase) {
    return { srTimeMs: null, userPbTimeMs: null }
  }

  try {
    const srQuery = supabase
      .from('sudoku_solves')
      .select('time_ms')
      .eq('difficulty', difficulty)
      .eq('hints_used', 0)
      .order('time_ms', { ascending: true })
      .limit(1)

    const pbQuery = userId
      ? supabase
          .from('sudoku_solves')
          .select('time_ms, hints_used')
          .eq('difficulty', difficulty)
          .eq('user_id', userId)
          .order('time_ms', { ascending: true })
          .limit(20)
      : null

    const [srRes, pbRes] = await Promise.all([srQuery, pbQuery])

    const srRow = srRes.data?.[0] as Record<string, unknown> | undefined
    const rawSr = srRow ? Number(srRow.time_ms) : NaN
    const srTimeMs = Number.isFinite(rawSr) && rawSr > 0 ? Math.round(rawSr) : null

    let userPbTimeMs: number | null = null
    if (pbRes?.data && pbRes.data.length > 0) {
      const rows = pbRes.data as Array<Record<string, unknown>>
      const noHintRow = rows.find((r) => Number(r.hints_used ?? 0) === 0) ?? rows[0]
      const rawPb = Number(noHintRow.time_ms)
      if (Number.isFinite(rawPb) && rawPb > 0) {
        userPbTimeMs = Math.round(rawPb)
      }
    }

    return { srTimeMs, userPbTimeMs }
  } catch {
    return { srTimeMs: null, userPbTimeMs: null }
  }
}

/**
 * Lưu thành tích giải Sudoku lên Supabase qua hàm RPC `submit_sudoku_solve(p_difficulty, p_time_ms, p_hints_used)`
 */
export async function submitSudokuSolveScore(params: {
  user: User
  prevProfile: PlayerProfile | null
  difficulty: SudokuDifficulty
  timeMs: number
  hintsUsed: number
  prevPbMs: number | null
  prevSrMs: number | null
}): Promise<{ reward: SubmitScoreReward; updatedProfile: PlayerProfile } | null> {
  if (!supabase) return null

  const { user, prevProfile, difficulty, timeMs, hintsUsed, prevPbMs, prevSrMs } = params
  const roundedMs = Math.max(100, Math.round(timeMs))
  const baseXp = SUDOKU_DIFFICULTY_META[difficulty].baseXp

  const { data, error } = await supabase.rpc('submit_sudoku_solve', {
    p_difficulty: difficulty,
    p_time_ms: roundedMs,
    p_hints_used: hintsUsed,
  })

  if (error) {
    console.warn('[Supabase submit_sudoku_solve error]:', error.message)
    return null
  }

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

  const beatLocalKnownSr = hintsUsed === 0 && (prevSrMs === null || roundedMs < prevSrMs)
  const beatLocalKnownPb = prevPbMs === null || roundedMs < prevPbMs

  // Dùng gợi ý (`hintsUsed > 0`) tuyệt đối không tính Kỷ lục Server (SR)
  const isNewSr =
    hintsUsed === 0 && (explicitSr || xpEarned >= baseXp + 250 || beatLocalKnownSr)
  const isNewPb =
    explicitPb ||
    (!isNewSr && xpEarned >= baseXp + 50) ||
    xpEarned >= baseXp + 300 ||
    (hintsUsed === 0 && beatLocalKnownPb)

  return {
    updatedProfile,
    reward: {
      xpEarned,
      baseXp,
      isNewPb,
      isNewSr,
      newLevel: updatedProfile.level,
      newTotalXp: updatedProfile.xp,
      leveledUp: updatedProfile.level > prevLevel,
    },
  }
}

/**
 * Lấy Top 20 người chơi giải Sudoku nhanh nhất theo từng độ khó (`easy` | `medium` | `hard`),
 * CHỈ tính các lượt không dùng gợi ý (`hints_used = 0`).
 */
export async function fetchSudokuLeaderboard(
  difficulty: SudokuDifficulty,
): Promise<SudokuLeaderboardEntry[]> {
  if (!supabase) return []

  const { data: rows, error } = await supabase
    .from('sudoku_solves')
    .select('*')
    .eq('difficulty', difficulty)
    .eq('hints_used', 0)
    .order('time_ms', { ascending: true })
    .limit(100)

  if (error || !rows || rows.length === 0) {
    return []
  }

  const bestByUser = new Map<string, Record<string, unknown>>()
  for (const raw of rows as Array<Record<string, unknown>>) {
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
    return {
      id: String(row.id ?? `${uid}-${difficulty}-${idx}`),
      userId: uid,
      displayName: prof?.displayName ?? 'Người chơi ẩn danh',
      avatarUrl: prof?.avatarUrl ?? null,
      level: prof?.level ?? 1,
      sudokuSolved: prof?.sudokuSolved ?? 1,
      timeMs: Math.round(Number(row.time_ms ?? 0)),
      difficulty,
      createdAt: String(row.created_at ?? ''),
    }
  })
}

/**
 * Cộng thưởng XP (+20 XP mức Dễ, +40 XP mức Khó) và lưu lịch sử khi người chơi thắng trận BO3 Cờ Caro với Máy
 */
export async function submitCaroAiMatchScore(params: {
  user: User
  prevProfile: PlayerProfile | null
  difficulty: 'easy' | 'hard'
  playerScore: number
  aiScore: number
  totalMoves: number
  durationMs: number
}): Promise<{ xpEarned: number; leveledUp: boolean; updatedProfile: PlayerProfile } | null> {
  if (!supabase) return null

  const baseXp = params.difficulty === 'hard' ? 40 : 20
  const modeLabel = params.difficulty === 'hard' ? 'ai_hard' : 'ai_easy'

  const { error } = await supabase.rpc('submit_score', {
    p_game_id: 'caro',
    p_mode: modeLabel,
    p_score_value: Math.max(1000, Math.round(params.durationMs)),
    p_sort_order: 'asc',
    p_base_xp: baseXp,
    p_metadata: {
      difficulty: params.difficulty,
      bo3_score: `${params.playerScore}-${params.aiScore}`,
      move_count: params.totalMoves,
    },
  })

  if (error) {
    console.warn('[Supabase submit_score caro error]:', error.message)
    return null
  }

  const updatedProfile = await fetchPlayerProfile(params.user)
  const prevLevel = params.prevProfile?.level ?? 1

  return {
    xpEarned: baseXp,
    leveledUp: updatedProfile.level > prevLevel,
    updatedProfile,
  }
}

/**
 * Lấy Top 20 Kỳ thủ Cờ Caro có số trận thắng (`caro_wins`) cao nhất từ bảng `profiles`
 */
export async function fetchCaroRankLeaderboard(): Promise<CaroRankLeaderboardEntry[]> {
  if (!supabase) return []

  const { data, error } = await supabase.from('profiles').select('*').limit(100)
  if (error || !data) return []

  const normalized = (data as Array<Record<string, unknown>>).map((row) =>
    normalizeProfileRow(row, null),
  )

  normalized.sort((a, b) => {
    if (b.caroWins !== a.caroWins) return b.caroWins - a.caroWins
    return b.xp - a.xp
  })

  return normalized.slice(0, 20).map((p) => ({
    userId: p.id,
    displayName: p.displayName,
    avatarUrl: p.avatarUrl,
    level: p.level,
    xp: p.xp,
    caroWins: p.caroWins,
  }))
}

/**
 * Lấy Top 20 Tuyển thủ Đấu Online 1v1 có số trận thắng (`rubik_wins`) cao nhất từ bảng `profiles`
 */
export async function fetchRubikRankLeaderboard(): Promise<RubikRankLeaderboardEntry[]> {
  if (!supabase) return []

  const { data, error } = await supabase.from('profiles').select('*').limit(100)
  if (error || !data) return []

  const normalized = (data as Array<Record<string, unknown>>).map((row) =>
    normalizeProfileRow(row, null),
  )

  normalized.sort((a, b) => {
    if (b.rubikWins !== a.rubikWins) return b.rubikWins - a.rubikWins
    return b.xp - a.xp
  })

  return normalized.slice(0, 20).map((p) => ({
    userId: p.id,
    displayName: p.displayName,
    avatarUrl: p.avatarUrl,
    level: p.level,
    xp: p.xp,
    rubikWins: p.rubikWins,
  }))
}

export interface ModeServerRanking {
  cubeSize: CubeSize
  rank: number | null
  totalPlayers: number
  pbTimeMs: number | null
  isServerRecordHolder: boolean
}

export interface SudokuModeServerRanking {
  difficulty: SudokuDifficulty
  rank: number | null
  totalPlayers: number
  pbTimeMs: number | null
  isServerRecordHolder: boolean
}

export interface PlayerRecentMatch {
  id: string
  gameId: string
  gameLabel: string
  modeLabel: string
  timeMs: number
  moveCount: number | null
  isPb: boolean
  isSr: boolean
  createdAt: string
}

export interface PlayerAchievementItem {
  id: string
  title: string
  description: string
  unlocked: boolean
  iconKey: 'rocket' | 'cube2' | 'cube3' | 'cube4' | 'flame' | 'crown' | 'star' | 'trophy'
}

export interface FullUserProfileBundle {
  profile: PlayerProfile
  xpRank: number | null
  totalServerPlayers: number
  rubikRankings: Record<CubeSize, ModeServerRanking>
  sudokuRankings: Record<SudokuDifficulty, SudokuModeServerRanking>
  sudokuSolvedCount: number
  achievements: PlayerAchievementItem[]
  recentMatches: PlayerRecentMatch[]
  totalGamesPlayed: number
}

function parseRubikSizeFromMode(rawMode: unknown): CubeSize | null {
  const str = String(rawMode ?? '').trim().toLowerCase()
  if (str === '2x2' || str === '2') return 2
  if (str === '3x3' || str === '3') return 3
  if (str === '4x4' || str === '4') return 4
  return null
}

/**
 * Tải trọn bộ dữ liệu Trang Cá Nhân Người Chơi (`/profile/:userId`):
 * - Thông tin cá nhân, Level, XP, Ngày tham gia
 * - Thứ hạng Tổng XP trên toàn Server & Thứ hạng từng chế độ Rubik (2x2, 3x3, 4x4) kèm PB
 * - Tự động đánh giá 8 Cột Mốc Thành Tích (Achievements) từ dữ liệu thật
 * - Lịch sử 10 ván đấu gần nhất kèm nhãn PB / SR
 */
export async function fetchFullUserProfileBundle(
  targetUserId: string,
  fallbackUser?: User | null,
): Promise<FullUserProfileBundle | null> {
  if (!targetUserId) return null

  if (!supabase) {
    if (fallbackUser && fallbackUser.id === targetUserId) {
      const guestProf = normalizeProfileRow(null, fallbackUser)
      return {
        profile: guestProf,
        xpRank: 1,
        totalServerPlayers: 1,
        rubikRankings: {
          2: { cubeSize: 2, rank: null, totalPlayers: 0, pbTimeMs: null, isServerRecordHolder: false },
          3: { cubeSize: 3, rank: null, totalPlayers: 0, pbTimeMs: null, isServerRecordHolder: false },
          4: { cubeSize: 4, rank: null, totalPlayers: 0, pbTimeMs: null, isServerRecordHolder: false },
        },
        sudokuRankings: {
          easy: { difficulty: 'easy', rank: null, totalPlayers: 0, pbTimeMs: null, isServerRecordHolder: false },
          medium: { difficulty: 'medium', rank: null, totalPlayers: 0, pbTimeMs: null, isServerRecordHolder: false },
          hard: { difficulty: 'hard', rank: null, totalPlayers: 0, pbTimeMs: null, isServerRecordHolder: false },
        },
        sudokuSolvedCount: 0,
        achievements: buildAchievements({
          totalGames: 0,
          solved2: false,
          solved3: false,
          solved4: false,
          everPb: false,
          everSr: false,
          level: guestProf.level,
        }),
        recentMatches: [],
        totalGamesPlayed: 0,
      }
    }
    return null
  }

  // Chạy song song truy vấn từ profiles, game_scores, sudoku_solves và xp_logs
  const [
    allProfilesRes,
    allRubikScoresRes,
    userScoresRes,
    userXpLogsRes,
    allSudokuSolvesRes,
    userSudokuSolvesRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').limit(1000),
    supabase
      .from('game_scores')
      .select('*')
      .eq('game_id', 'rubik')
      .order('score_value', { ascending: true })
      .limit(2000),
    supabase
      .from('game_scores')
      .select('*')
      .eq('user_id', targetUserId)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase.from('xp_logs').select('*').eq('user_id', targetUserId).limit(200),
    supabase
      .from('sudoku_solves')
      .select('*')
      .eq('hints_used', 0)
      .order('time_ms', { ascending: true })
      .limit(2000),
    supabase
      .from('sudoku_solves')
      .select('*')
      .eq('user_id', targetUserId)
      .limit(200),
  ])

  const allProfileRows = (allProfilesRes.data ?? []) as Array<Record<string, unknown>>
  const normalizedProfiles = allProfileRows.map((r) => normalizeProfileRow(r, null))
  normalizedProfiles.sort((a, b) => b.xp - a.xp)

  let targetProfile = normalizedProfiles.find((p) => p.id === targetUserId) ?? null
  if (!targetProfile) {
    // Thử truy vấn đơn lẻ hoặc fallback nếu tài khoản mới tạo chưa kịp đồng bộ
    const { data: singleProf } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', targetUserId)
      .maybeSingle()

    if (singleProf) {
      targetProfile = normalizeProfileRow(
        singleProf as Record<string, unknown>,
        fallbackUser?.id === targetUserId ? fallbackUser : null,
      )
    } else if (fallbackUser && fallbackUser.id === targetUserId) {
      targetProfile = normalizeProfileRow(null, fallbackUser)
    } else {
      return null
    }
  }

  const totalServerPlayers = Math.max(
    normalizedProfiles.length,
    targetProfile ? 1 : 0,
  )
  const foundXpIdx = normalizedProfiles.findIndex((p) => p.id === targetUserId)
  const xpRank = foundXpIdx >= 0 ? foundXpIdx + 1 : totalServerPlayers

  // Tính thứ hạng thực tế trên Server cho từng chế độ Rubik 2x2, 3x3, 4x4
  const rubikBestByMode: Record<CubeSize, Map<string, number>> = {
    2: new Map(),
    3: new Map(),
    4: new Map(),
  }

  const allRubikRows = (allRubikScoresRes.data ?? []) as Array<Record<string, unknown>>
  for (const row of allRubikRows) {
    const uid = String(row.user_id ?? '')
    const sz = parseRubikSizeFromMode(row.mode)
    const val = Number(row.score_value ?? row.time_ms ?? NaN)
    if (!uid || !sz || !Number.isFinite(val) || val <= 0) continue

    const map = rubikBestByMode[sz]
    const prev = map.get(uid)
    if (prev === undefined || val < prev) {
      map.set(uid, val)
    }
  }

  const computeModeRanking = (sz: CubeSize): ModeServerRanking => {
    const entries = Array.from(rubikBestByMode[sz].entries()).sort((a, b) => a[1] - b[1])
    const idx = entries.findIndex(([uid]) => uid === targetUserId)
    const pb = idx >= 0 ? entries[idx][1] : null
    return {
      cubeSize: sz,
      rank: idx >= 0 ? idx + 1 : null,
      totalPlayers: entries.length,
      pbTimeMs: pb,
      isServerRecordHolder: idx === 0 && entries.length > 0,
    }
  }

  const rubikRankings: Record<CubeSize, ModeServerRanking> = {
    2: computeModeRanking(2),
    3: computeModeRanking(3),
    4: computeModeRanking(4),
  }

  // Tính thứ hạng & Kỷ lục cá nhân (PB) cho từng độ khó Sudoku (Dễ, Trung bình, Khó)
  const sudokuBestNoHintByDiff: Record<SudokuDifficulty, Map<string, number>> = {
    easy: new Map(),
    medium: new Map(),
    hard: new Map(),
  }

  const parseSudokuDiff = (raw: unknown): SudokuDifficulty | null => {
    const s = String(raw ?? '').trim().toLowerCase()
    if (s === 'easy' || s === 'medium' || s === 'hard') return s
    return null
  }

  const allSudokuRows = (allSudokuSolvesRes.data ?? []) as Array<Record<string, unknown>>
  for (const row of allSudokuRows) {
    const uid = String(row.user_id ?? '')
    const diff = parseSudokuDiff(row.difficulty)
    const val = Number(row.time_ms ?? NaN)
    if (!uid || !diff || !Number.isFinite(val) || val <= 0) continue

    const map = sudokuBestNoHintByDiff[diff]
    const prev = map.get(uid)
    if (prev === undefined || val < prev) {
      map.set(uid, Math.round(val))
    }
  }

  const rawUserSudoku = (userSudokuSolvesRes.data ?? []) as Array<Record<string, unknown>>
  const userAnySudokuPb: Record<SudokuDifficulty, number | null> = {
    easy: null,
    medium: null,
    hard: null,
  }
  for (const row of rawUserSudoku) {
    const diff = parseSudokuDiff(row.difficulty)
    const val = Number(row.time_ms ?? NaN)
    if (!diff || !Number.isFinite(val) || val <= 0) continue
    const cur = userAnySudokuPb[diff]
    if (cur === null || val < cur) {
      userAnySudokuPb[diff] = Math.round(val)
    }
  }

  const computeSudokuRanking = (diff: SudokuDifficulty): SudokuModeServerRanking => {
    const entries = Array.from(sudokuBestNoHintByDiff[diff].entries()).sort(
      (a, b) => a[1] - b[1],
    )
    const idx = entries.findIndex(([uid]) => uid === targetUserId)
    const noHintPb = idx >= 0 ? entries[idx][1] : null
    return {
      difficulty: diff,
      rank: idx >= 0 ? idx + 1 : null,
      totalPlayers: entries.length,
      pbTimeMs: noHintPb ?? userAnySudokuPb[diff],
      isServerRecordHolder: idx === 0 && entries.length > 0,
    }
  }

  const sudokuRankings: Record<SudokuDifficulty, SudokuModeServerRanking> = {
    easy: computeSudokuRanking('easy'),
    medium: computeSudokuRanking('medium'),
    hard: computeSudokuRanking('hard'),
  }

  const sudokuSolvedCount = Math.max(targetProfile.sudokuSolved, rawUserSudoku.length)

  // Phân tích lịch sử ván đấu của người chơi để gắn cờ PB / SR chính xác
  const rawUserScores = (userScoresRes.data ?? []) as Array<Record<string, unknown>>
  const totalGamesPlayed = rawUserScores.length + sudokuSolvedCount

  // Duyệt theo thứ tự thời gian tăng dần (cũ -> mới) để xác định ván nào lập kỷ lục PB
  const chronological = [...rawUserScores].reverse()
  const runningBestByModeKey = new Map<string, number>()
  const pbRowIds = new Set<string>()
  const srRowIds = new Set<string>()

  for (let i = 0; i < chronological.length; i++) {
    const row = chronological[i]
    const rowKey = String(row.id ?? `idx-${i}`)
    const gameId = String(row.game_id ?? 'rubik')
    const sz = parseRubikSizeFromMode(row.mode)
    const modeKey = sz ? `${gameId}:${sz}` : `${gameId}:${String(row.mode ?? '')}`
    const val = Number(row.score_value ?? row.time_ms ?? NaN)
    const meta =
      row.metadata && typeof row.metadata === 'object'
        ? (row.metadata as Record<string, unknown>)
        : {}

    const explicitPb = Boolean(
      row.is_pb ?? row.is_new_pb ?? meta.is_pb ?? meta.is_new_pb,
    )
    const explicitSr = Boolean(
      row.is_sr ??
        row.is_new_sr ??
        row.is_server_record ??
        meta.is_sr ??
        meta.is_new_sr ??
        meta.is_server_record,
    )

    if (Number.isFinite(val) && val > 0) {
      const prevBest = runningBestByModeKey.get(modeKey)
      if (prevBest === undefined || val < prevBest) {
        runningBestByModeKey.set(modeKey, val)
        pbRowIds.add(rowKey)
      }
      // Nếu thành tích ván này đúng bằng Kỷ lục Server #1 hiện tại của chế độ đó
      if (
        sz &&
        rubikRankings[sz].isServerRecordHolder &&
        rubikRankings[sz].pbTimeMs === val
      ) {
        srRowIds.add(rowKey)
      }
    }

    if (explicitPb) pbRowIds.add(rowKey)
    if (explicitSr) srRowIds.add(rowKey)
  }

  // Kiểm tra thêm bảng `xp_logs` xem người chơi đã từng nhận thưởng PB (+50) hoặc SR (+250) trong quá khứ chưa
  const xpLogRows = (userXpLogsRes.data ?? []) as Array<Record<string, unknown>>
  let xpLogsHasPb = false
  let xpLogsHasSr = false
  for (const log of xpLogRows) {
    const reasonStr = JSON.stringify(log).toLowerCase()
    const amount = Number(log.xp_amount ?? log.amount ?? log.xp ?? 0)
    if (
      reasonStr.includes('server_record') ||
      reasonStr.includes('"sr"') ||
      reasonStr.includes('new_sr') ||
      amount >= 250
    ) {
      xpLogsHasSr = true
    }
    if (
      reasonStr.includes('personal_best') ||
      reasonStr.includes('"pb"') ||
      reasonStr.includes('new_pb') ||
      (amount >= 65 && amount < 250)
    ) {
      xpLogsHasPb = true
    }
  }

  const gameScoreMatches: PlayerRecentMatch[] = rawUserScores.slice(0, 10).map((row, idx) => {
    const rowKey = String(row.id ?? `recent-${idx}`)
    const rawChronoIdx = chronological.indexOf(row)
    const lookupKey = String(row.id ?? `idx-${rawChronoIdx}`)
    const gameId = String(row.game_id ?? 'rubik')
    const sz = parseRubikSizeFromMode(row.mode)
    const rawModeStr = String(row.mode ?? 'Tiêu chuẩn')
    const modeLabel = sz
      ? `${sz}×${sz}`
      : rawModeStr === 'ai_hard'
        ? 'AI Khó (BO3)'
        : rawModeStr === 'ai_easy'
          ? 'AI Dễ (BO3)'
          : rawModeStr
    const meta =
      row.metadata && typeof row.metadata === 'object'
        ? (row.metadata as Record<string, unknown>)
        : {}
    const moveRaw = meta.move_count ?? meta.moveCount
    const moveCount =
      moveRaw !== undefined && moveRaw !== null && Number.isFinite(Number(moveRaw))
        ? Number(moveRaw)
        : null

    return {
      id: rowKey,
      gameId,
      gameLabel:
        gameId === 'rubik'
          ? 'Rubik 3D Master'
          : gameId === 'caro'
            ? 'Cờ Caro Đấu Trí'
            : gameId,
      modeLabel,
      timeMs: Number(row.score_value ?? row.time_ms ?? 0),
      moveCount,
      isPb: gameId === 'rubik' && pbRowIds.has(lookupKey),
      isSr: gameId === 'rubik' && srRowIds.has(lookupKey),
      createdAt: String(row.created_at ?? ''),
    }
  })

  const sudokuRecentMatches: PlayerRecentMatch[] = [...rawUserSudoku]
    .sort((a, b) => {
      const ta = a.created_at ? new Date(String(a.created_at)).getTime() : 0
      const tb = b.created_at ? new Date(String(b.created_at)).getTime() : 0
      return tb - ta
    })
    .slice(0, 10)
    .map((row, idx) => {
      const diff = parseSudokuDiff(row.difficulty) ?? 'easy'
      const timeVal = Math.round(Number(row.time_ms ?? 0))
      const hints = Number(row.hints_used ?? 0)
      const isNoHint = hints === 0
      const isDiffSr =
        isNoHint &&
        sudokuRankings[diff].isServerRecordHolder &&
        sudokuRankings[diff].pbTimeMs === timeVal
      const isDiffPb = sudokuRankings[diff].pbTimeMs === timeVal

      return {
        id: String(row.id ?? `sudoku-recent-${idx}`),
        gameId: 'sudoku',
        gameLabel: 'Sudoku Trí Tuệ',
        modeLabel: SUDOKU_DIFFICULTY_META[diff].label,
        timeMs: timeVal,
        moveCount: null,
        isPb: isDiffPb,
        isSr: isDiffSr,
        createdAt: String(row.created_at ?? ''),
      }
    })

  const recentMatches = [...gameScoreMatches, ...sudokuRecentMatches]
    .sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0
      return tb - ta
    })
    .slice(0, 10)

  const hasAnySudokuPb = SUDOKU_DIFFICULTIES.some(
    (d) => sudokuRankings[d].pbTimeMs !== null,
  )
  const hasAnySudokuSr = SUDOKU_DIFFICULTIES.some(
    (d) => sudokuRankings[d].isServerRecordHolder,
  )

  const everPb =
    pbRowIds.size > 0 ||
    xpLogsHasPb ||
    hasAnySudokuPb ||
    rubikRankings[2].pbTimeMs !== null ||
    rubikRankings[3].pbTimeMs !== null ||
    rubikRankings[4].pbTimeMs !== null

  const everSr =
    srRowIds.size > 0 ||
    xpLogsHasSr ||
    hasAnySudokuSr ||
    rubikRankings[2].isServerRecordHolder ||
    rubikRankings[3].isServerRecordHolder ||
    rubikRankings[4].isServerRecordHolder

  const achievements = buildAchievements({
    totalGames: totalGamesPlayed,
    solved2: rubikRankings[2].pbTimeMs !== null,
    solved3: rubikRankings[3].pbTimeMs !== null,
    solved4: rubikRankings[4].pbTimeMs !== null,
    everPb,
    everSr,
    level: targetProfile.level,
  })

  return {
    profile: targetProfile,
    xpRank,
    totalServerPlayers,
    rubikRankings,
    sudokuRankings,
    sudokuSolvedCount,
    achievements,
    recentMatches,
    totalGamesPlayed,
  }
}

function buildAchievements(flags: {
  totalGames: number
  solved2: boolean
  solved3: boolean
  solved4: boolean
  everPb: boolean
  everSr: boolean
  level: number
}): PlayerAchievementItem[] {
  return [
    {
      id: 'first-game',
      title: 'Khởi đầu hành trình',
      description: 'Hoàn thành ván game đầu tiên trên GamehubChildren.',
      unlocked: flags.totalGames >= 1,
      iconKey: 'rocket',
    },
    {
      id: 'rubik-2x2',
      title: 'Chinh phục 2×2',
      description: 'Hoàn thành khối Rubik 2×2 trong chế độ Freeplay tính giờ.',
      unlocked: flags.solved2,
      iconKey: 'cube2',
    },
    {
      id: 'rubik-3x3',
      title: 'Bậc thầy 3×3',
      description: 'Hoàn thành khối Rubik 3×3 chuẩn quốc tế trong chế độ Freeplay.',
      unlocked: flags.solved3,
      iconKey: 'cube3',
    },
    {
      id: 'rubik-4x4',
      title: 'Chinh phục 4×4',
      description: 'Giải thành công khối Rubik 4×4 (vượt qua thử thách ghép tâm & Parity).',
      unlocked: flags.solved4,
      iconKey: 'cube4',
    },
    {
      id: 'personal-best',
      title: 'Vượt qua chính mình',
      description: 'Thiết lập ít nhất 1 Kỷ lục cá nhân (PB) chính thức.',
      unlocked: flags.everPb,
      iconKey: 'flame',
    },
    {
      id: 'server-champion',
      title: 'Nhà vô địch Server',
      description: 'Từng nắm giữ ngôi vị Top 1 Kỷ lục Server (SR).',
      unlocked: flags.everSr,
      iconKey: 'crown',
    },
    {
      id: 'diligent-rookie',
      title: 'Tân binh chăm chỉ',
      description: 'Tích lũy kinh nghiệm đạt từ Level 3 trở lên.',
      unlocked: flags.level >= 3,
      iconKey: 'star',
    },
    {
      id: 'gamehub-master',
      title: 'Cao thủ GamehubChildren',
      description: 'Chinh phục cột mốc đẳng cấp Level 5 trở lên.',
      unlocked: flags.level >= 5,
      iconKey: 'trophy',
    },
  ]
}
