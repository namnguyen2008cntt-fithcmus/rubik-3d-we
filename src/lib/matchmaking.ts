import { generateScrambleMoves } from './cube'
import type { CubeSize } from './cube'
import { normalizeProfileRow, supabase } from './supabase'
import type { PlayerProfile } from './supabase'

export type CubeType = '2x2' | '3x3' | '4x4'
export type OnlineMatchStatus = 'waiting' | 'playing' | 'finished' | 'cancelled'

/**
 * Định nghĩa khớp 100% các cột thực tế của bảng `rubik_matches` trên Supabase:
 * (`id`, `room_code`, `cube_type`, `scramble`, `status`, `player1_id`, `player2_id`,
 *  `player1_time_ms`, `player2_time_ms`, `player1_moves`, `player2_moves`,
 *  `first_finished_at`, `winner_id`, `win_reason`)
 */
export interface RubikMatchRow {
  id: string
  room_code: string | null
  cube_type: CubeType
  scramble: string
  status: string
  player1_id: string
  player2_id: string | null
  player1_time_ms: number | null
  player2_time_ms: number | null
  player1_moves: number | null
  player2_moves: number | null
  first_finished_at: string | null
  winner_id: string | null
  win_reason: string | null
  created_at?: string | null
}

export interface RubikOnlineMatch {
  id: string
  roomCode: string | null
  cubeType: CubeType
  isPrivate: boolean
  scramble: string
  status: OnlineMatchStatus
  player1Id: string
  player2Id: string | null
  player1TimeMs: number | null
  player2TimeMs: number | null
  player1Moves: number | null
  player2Moves: number | null
  firstFinishedAt: string | null
  winnerId: string | null
  winReason: string | null
  isTimeoutWin: boolean
  createdAt: string | null
}

const PRIVATE_FIRST_CHARS = 'ABCDEFGHJKLNPRSTUVWXYZ23456789'
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function cubeSizeToCubeType(size: CubeSize): CubeType {
  if (size === 2) return '2x2'
  if (size === 4) return '4x4'
  return '3x3'
}

export function cubeTypeToCubeSize(cubeType: CubeType): CubeSize {
  if (cubeType === '2x2') return 2
  if (cubeType === '4x4') return 4
  return 3
}

export function parseCubeType(raw: unknown): CubeType {
  const s = String(raw ?? '3x3').trim().toLowerCase()
  if (s === '2x2' || s === '2') return '2x2'
  if (s === '4x4' || s === '4') return '4x4'
  return '3x3'
}

export function generatePrivateRoomCode(): string {
  let code = PRIVATE_FIRST_CHARS[Math.floor(Math.random() * PRIVATE_FIRST_CHARS.length)]
  for (let i = 1; i < 6; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
  }
  return code
}

function generateQuickMatchCode(): string {
  let code = 'QM'
  for (let i = 0; i < 4; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
  }
  return code
}

function toNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null
  const n = Number(val)
  return Number.isFinite(n) ? n : null
}

export function normalizeMatchRow(
  row: Partial<RubikMatchRow> & Record<string, unknown>,
): RubikOnlineMatch {
  const roomCodeRaw = row.room_code
  const roomCode =
    roomCodeRaw !== null && roomCodeRaw !== undefined && String(roomCodeRaw).trim() !== ''
      ? String(roomCodeRaw).trim().toUpperCase()
      : null

  // Phân biệt phòng riêng 6 ký tự của bạn bè và phòng Tìm trận nhanh (mã bắt đầu bằng 'QM' hoặc null)
  const isPrivate = Boolean(roomCode && !roomCode.startsWith('QM'))

  const cubeType = parseCubeType(row.cube_type)

  const p1Time = toNullableNumber(row.player1_time_ms)
  const p2Time = toNullableNumber(row.player2_time_ms)
  const p1Moves = toNullableNumber(row.player1_moves)
  const p2Moves = toNullableNumber(row.player2_moves)

  const rawStatus = String(row.status ?? 'waiting').toLowerCase()
  let status: OnlineMatchStatus =
    rawStatus === 'playing' || rawStatus === 'active' || rawStatus === 'in_progress'
      ? 'playing'
      : rawStatus === 'finished' || rawStatus === 'completed'
        ? 'finished'
        : rawStatus === 'cancelled' || rawStatus === 'abandoned'
          ? 'cancelled'
          : 'waiting'

  const player1Id = String(row.player1_id ?? '')
  const player2Id = row.player2_id ? String(row.player2_id) : null

  // Nếu cả 2 người chơi đã có kết quả thời gian -> trạng thái thực tế là finished
  if (p1Time !== null && p2Time !== null) {
    status = 'finished'
  } else if (status === 'waiting' && player2Id) {
    status = 'playing'
  }

  let winnerId = row.winner_id ? String(row.winner_id) : null
  if (!winnerId && status === 'finished' && p1Time !== null && p2Time !== null) {
    winnerId = p1Time <= p2Time ? player1Id : player2Id
  }

  const winReason =
    row.win_reason !== null && row.win_reason !== undefined && String(row.win_reason).trim() !== ''
      ? String(row.win_reason)
      : null

  const reasonLower = (winReason ?? '').toLowerCase()
  const isTimeoutWin =
    reasonLower.includes('timeout') ||
    (status === 'finished' &&
      Boolean(winnerId) &&
      ((p1Time !== null && p2Time === null) || (p2Time !== null && p1Time === null)))

  const createdAt =
    row.created_at !== null && row.created_at !== undefined && String(row.created_at).trim() !== ''
      ? String(row.created_at)
      : null

  return {
    id: String(row.id ?? ''),
    roomCode,
    cubeType,
    isPrivate,
    scramble: String(row.scramble ?? ''),
    status,
    player1Id,
    player2Id,
    player1TimeMs: p1Time,
    player2TimeMs: p2Time,
    player1Moves: p1Moves,
    player2Moves: p2Moves,
    firstFinishedAt: row.first_finished_at ? String(row.first_finished_at) : null,
    winnerId,
    winReason,
    isTimeoutWin,
    createdAt,
  }
}

export async function fetchProfileByUserId(userId: string): Promise<PlayerProfile | null> {
  if (!supabase || !userId) return null
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
    if (error || !data) return null
    return normalizeProfileRow(data as Record<string, unknown>, null)
  } catch {
    return null
  }
}

export async function fetchMatchById(matchId: string): Promise<RubikOnlineMatch | null> {
  if (!supabase || !matchId) return null
  const { data, error } = await supabase
    .from('rubik_matches')
    .select('*')
    .eq('id', matchId)
    .maybeSingle()
  if (error || !data) return null
  return normalizeMatchRow(data as Partial<RubikMatchRow> & Record<string, unknown>)
}

/**
 * Tạo dòng phòng chờ mới trong bảng `rubik_matches` với đúng các cột chuẩn:
 * (`room_code`, `cube_type`, `scramble`, `status`, `player1_id`)
 */
async function insertWaitingMatch(params: {
  userId: string
  cubeType: CubeType
  isPrivate: boolean
  scramble: string
}): Promise<RubikOnlineMatch> {
  if (!supabase) {
    throw new Error('Chưa cấu hình kết nối Supabase.')
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const roomCode = params.isPrivate ? generatePrivateRoomCode() : generateQuickMatchCode()

    const { data, error } = await supabase
      .from('rubik_matches')
      .insert({
        room_code: roomCode,
        cube_type: params.cubeType,
        scramble: params.scramble,
        status: 'waiting',
        player1_id: params.userId,
      })
      .select('*')
      .single()

    if (!error && data) {
      return normalizeMatchRow(data as Partial<RubikMatchRow> & Record<string, unknown>)
    }

    // Nếu trùng ngẫu nhiên mã `room_code` (unique constraint), tự thử sinh lại mã mới
    if (error?.code === '23505' || error?.message?.toLowerCase().includes('duplicate')) {
      continue
    }

    throw new Error(error?.message ?? 'Không thể tạo phòng thi đấu mới.')
  }

  throw new Error('Không thể khởi tạo phòng đấu trên máy chủ.')
}

async function joinMatchRowAsPlayer2(
  matchId: string,
  userId: string,
): Promise<RubikOnlineMatch | null> {
  if (!supabase) return null

  const { data, error } = await supabase
    .from('rubik_matches')
    .update({
      player2_id: userId,
      status: 'playing',
    })
    .eq('id', matchId)
    .eq('status', 'waiting')
    .is('player2_id', null)
    .select('*')
    .maybeSingle()

  if (error || !data) {
    return null
  }

  return normalizeMatchRow(data as Partial<RubikMatchRow> & Record<string, unknown>)
}

/**
 * Tìm trận nhanh (Quick Match):
 * - Tìm phòng `waiting` công khai cùng `cube_type` để ghép ngay
 * - Nếu chưa có ai đang chờ, tự tạo phòng công khai mới và chờ đối thủ vào
 */
export async function findOrCreateQuickMatch(
  userId: string,
  cubeSize: CubeSize,
): Promise<RubikOnlineMatch> {
  if (!supabase) {
    throw new Error('Chưa cấu hình kết nối Supabase.')
  }

  const cubeType = cubeSizeToCubeType(cubeSize)
  const cutoffMs = Date.now() - 15 * 60 * 1000

  const { data: waitingRows } = await supabase
    .from('rubik_matches')
    .select('*')
    .eq('status', 'waiting')
    .eq('cube_type', cubeType)
    .is('player2_id', null)
    .neq('player1_id', userId)
    .limit(25)

  if (waitingRows && waitingRows.length > 0) {
    const candidates = (waitingRows as Array<Partial<RubikMatchRow> & Record<string, unknown>>)
      .map(normalizeMatchRow)
      .filter((c) => c.cubeType === cubeType && !c.isPrivate)

    // Ưu tiên phòng tạo sớm hơn nếu bảng có trả về `created_at`
    candidates.sort((a, b) => {
      if (!a.createdAt || !b.createdAt) return 0
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    })

    for (const candidate of candidates) {
      if (candidate.createdAt) {
        const createdTime = new Date(candidate.createdAt).getTime()
        if (Number.isFinite(createdTime) && createdTime < cutoffMs) {
          continue
        }
      }

      const joined = await joinMatchRowAsPlayer2(candidate.id, userId)
      if (joined) {
        return joined
      }
    }
  }

  const scramble = generateScrambleMoves(cubeSize).join(' ')
  return insertWaitingMatch({
    userId,
    cubeType,
    isPrivate: false,
    scramble,
  })
}

/**
 * Tạo phòng riêng có mã phòng 6 ký tự để mời bạn bè
 */
export async function createPrivateMatch(
  userId: string,
  cubeSize: CubeSize,
): Promise<RubikOnlineMatch> {
  const cubeType = cubeSizeToCubeType(cubeSize)
  const scramble = generateScrambleMoves(cubeSize).join(' ')
  return insertWaitingMatch({
    userId,
    cubeType,
    isPrivate: true,
    scramble,
  })
}

/**
 * Nhập mã phòng 6 ký tự để vào đấu với bạn bè
 */
export async function joinMatchByRoomCode(
  userId: string,
  rawCode: string,
): Promise<RubikOnlineMatch> {
  if (!supabase) {
    throw new Error('Chưa cấu hình kết nối Supabase.')
  }

  const cleanCode = rawCode.trim().toUpperCase()
  if (cleanCode.length !== 6) {
    throw new Error('Mã phòng phải gồm đúng 6 ký tự.')
  }

  const { data: rows, error } = await supabase
    .from('rubik_matches')
    .select('*')
    .eq('room_code', cleanCode)
    .limit(10)

  if (error || !rows || rows.length === 0) {
    throw new Error(`Không tìm thấy phòng chờ có mã "${cleanCode}".`)
  }

  const normalizedRows = (
    rows as Array<Partial<RubikMatchRow> & Record<string, unknown>>
  ).map(normalizeMatchRow)

  normalizedRows.sort((a, b) => {
    if (!a.createdAt || !b.createdAt) return 0
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })

  const waitingRow = normalizedRows.find((m) => m.status === 'waiting' && !m.player2Id)

  if (!waitingRow) {
    throw new Error(`Phòng "${cleanCode}" đã đủ người chơi hoặc đã kết thúc.`)
  }

  if (waitingRow.player1Id === userId) {
    return waitingRow
  }

  const joined = await joinMatchRowAsPlayer2(waitingRow.id, userId)
  if (!joined) {
    throw new Error('Phòng vừa được người chơi khác tham gia. Vui lòng thử lại.')
  }

  return joined
}

/**
 * Hủy phòng đang chờ khi người tạo thoát trước khi có đối thủ
 */
export async function cancelWaitingMatch(matchId: string, userId: string): Promise<void> {
  if (!supabase || !matchId) return

  const { error } = await supabase
    .from('rubik_matches')
    .delete()
    .eq('id', matchId)
    .eq('player1_id', userId)
    .eq('status', 'waiting')

  if (error) {
    await supabase
      .from('rubik_matches')
      .update({ status: 'cancelled' })
      .eq('id', matchId)
      .eq('player1_id', userId)
      .eq('status', 'waiting')
  }
}

/**
 * Gửi kết quả hoàn thành khối Rubik của người chơi lên Server qua RPC `submit_match_solve`
 */
export async function submitMatchSolveRpc(params: {
  matchId: string
  timeMs: number
  moveCount: number
}): Promise<RubikOnlineMatch | null> {
  if (!supabase) return null

  const safeTimeMs = Math.max(10, Math.round(params.timeMs))

  const { error } = await supabase.rpc('submit_match_solve', {
    p_match_id: params.matchId,
    p_time_ms: safeTimeMs,
    p_move_count: params.moveCount,
  })

  if (error) {
    // Dự phòng nếu hàm RPC trên DB đặt tên tham số là `p_moves` thay cho `p_move_count`
    if (error.message.includes('p_move_count') || error.message.includes('submit_match_solve')) {
      const retry = await supabase.rpc('submit_match_solve', {
        p_match_id: params.matchId,
        p_time_ms: safeTimeMs,
        p_moves: params.moveCount,
      })
      if (retry.error) {
        console.warn('[submit_match_solve error]:', retry.error.message)
      }
    } else {
      console.warn('[submit_match_solve error]:', error.message)
    }
  }

  return fetchMatchById(params.matchId)
}

/**
 * Yêu cầu xử thắng khi hết 180 giây (3 phút) từ mốc `first_finished_at` mà đối thủ chưa giải xong
 */
export async function claimMatchTimeoutRpc(matchId: string): Promise<RubikOnlineMatch | null> {
  if (!supabase || !matchId) return null

  const { error } = await supabase.rpc('claim_match_timeout', {
    p_match_id: matchId,
  })

  if (error) {
    console.warn('[claim_match_timeout error]:', error.message)
  }

  return fetchMatchById(matchId)
}

/**
 * Lắng nghe trực tiếp thay đổi của phòng đấu qua Supabase Realtime (`postgres_changes`)
 * kết hợp kiểm tra định kỳ dự phòng 2.5s chống rớt gói tin mạng di động.
 */
export function subscribeToMatchRealtime(
  matchId: string,
  onMatchUpdate: (match: RubikOnlineMatch) => void,
): () => void {
  if (!supabase || !matchId) return () => {}

  let active = true

  const channel = supabase
    .channel(`rubik_match_${matchId}_${Math.random().toString(36).slice(2, 6)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'rubik_matches',
        filter: `id=eq.${matchId}`,
      },
      (payload) => {
        if (!active) return
        if (payload.new && typeof payload.new === 'object' && Object.keys(payload.new).length > 0) {
          onMatchUpdate(
            normalizeMatchRow(payload.new as Partial<RubikMatchRow> & Record<string, unknown>),
          )
        }
      },
    )
    .subscribe()

  // Đồng bộ định kỳ 2.5s dự phòng trường hợp WebSocket đang kết nối lại
  const pollTimer = window.setInterval(() => {
    if (!active) return
    void fetchMatchById(matchId).then((fresh) => {
      if (active && fresh) {
        onMatchUpdate(fresh)
      }
    })
  }, 2500)

  return () => {
    active = false
    window.clearInterval(pollTimer)
    void supabase?.removeChannel(channel)
  }
}
