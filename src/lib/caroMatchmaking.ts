import { CARO_BOARD_SIZE, countCaroStones, createEmptyCaroBoard, isValidCaroCoord } from './caro'
import type { CaroBoard, CaroCoord, CaroMark, RpsChoice } from './caro'
import { generatePrivateRoomCode } from './matchmaking'
import { normalizeProfileRow, supabase } from './supabase'
import type { PlayerProfile } from './supabase'

export type CaroOnlineStatus = 'waiting' | 'rps' | 'playing' | 'finished' | 'cancelled'

export interface CaroOnlineMatch {
  id: string
  roomCode: string | null
  isPrivate: boolean
  status: CaroOnlineStatus
  player1Id: string
  player2Id: string | null
  player1Score: number
  player2Score: number
  roundNumber: number
  player1Rps: RpsChoice | null
  player2Rps: RpsChoice | null
  xPlayerId: string | null
  currentTurnPlayerId: string | null
  board: CaroBoard
  lastMove: CaroCoord | null
  turnStartedAt: string | null
  winnerId: string | null
  winReason: string | null
  isTimeoutWin: boolean
  createdAt: string | null
}

const QUICK_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function generateCaroQuickCode(): string {
  let code = 'QM'
  for (let i = 0; i < 4; i++) {
    code += QUICK_ALPHABET[Math.floor(Math.random() * QUICK_ALPHABET.length)]
  }
  return code
}

function toIntOrZero(val: unknown): number {
  const n = Number(val)
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0
}

function parseRpsChoice(raw: unknown): RpsChoice | null {
  if (!raw) return null
  const s = String(raw).trim().toLowerCase()
  if (s === 'rock' || s === 'bua') return 'rock'
  if (s === 'paper' || s === 'bao') return 'paper'
  if (s === 'scissors' || s === 'keo') return 'scissors'
  return null
}

function parseCellMark(
  raw: unknown,
  player1Id: string,
  player2Id: string | null,
  explicitXPlayerId: string | null,
): CaroMark | null {
  if (raw === null || raw === undefined || raw === '' || raw === 0 || raw === '.' || raw === ' ') {
    return null
  }
  const s = String(raw).trim()
  const upper = s.toUpperCase()
  if (upper === 'X') return 'X'
  if (upper === 'O') return 'O'
  if (s === '1') {
    if (explicitXPlayerId && player2Id && explicitXPlayerId === player2Id) return 'O'
    return 'X'
  }
  if (s === '2') {
    if (explicitXPlayerId && player2Id && explicitXPlayerId === player2Id) return 'X'
    return 'O'
  }
  if (player1Id && s === player1Id) {
    return explicitXPlayerId && explicitXPlayerId !== player1Id ? 'O' : 'X'
  }
  if (player2Id && s === player2Id) {
    return explicitXPlayerId === player2Id ? 'X' : 'O'
  }
  return null
}

/**
 * Đọc linh hoạt bàn cờ 15x15 từ `caro_matches.board` (mảng 2D 15x15, mảng 1D 225 ô, chuỗi 225 ký tự, hoặc danh sách nước đi)
 */
function parseBoard15x15(
  rawBoard: unknown,
  rawMoves: unknown,
  player1Id: string,
  player2Id: string | null,
  explicitXPlayerId: string | null,
): { board: CaroBoard; inferredLastMove: CaroCoord | null } {
  const board = createEmptyCaroBoard()
  let inferredLastMove: CaroCoord | null = null

  let parsedRaw = rawBoard
  if (typeof parsedRaw === 'string') {
    const trimmed = parsedRaw.trim()
    if (trimmed.startsWith('[')) {
      try {
        parsedRaw = JSON.parse(trimmed)
      } catch {
        // Giữ nguyên dạng chuỗi
      }
    } else if (trimmed.length === CARO_BOARD_SIZE * CARO_BOARD_SIZE) {
      for (let idx = 0; idx < trimmed.length; idx++) {
        const r = Math.floor(idx / CARO_BOARD_SIZE)
        const c = idx % CARO_BOARD_SIZE
        board[r][c] = parseCellMark(trimmed[idx], player1Id, player2Id, explicitXPlayerId)
      }
      return { board, inferredLastMove }
    }
  }

  if (Array.isArray(parsedRaw)) {
    // 1. Mảng 2D 15x15
    if (parsedRaw.length === CARO_BOARD_SIZE && Array.isArray(parsedRaw[0])) {
      for (let r = 0; r < CARO_BOARD_SIZE; r++) {
        const rowArr = parsedRaw[r] as unknown[]
        for (let c = 0; c < CARO_BOARD_SIZE; c++) {
          board[r][c] = parseCellMark(rowArr?.[c], player1Id, player2Id, explicitXPlayerId)
        }
      }
      return { board, inferredLastMove }
    }

    // 2. Mảng 1D 225 phần tử
    if (
      parsedRaw.length === CARO_BOARD_SIZE * CARO_BOARD_SIZE &&
      !Array.isArray(parsedRaw[0]) &&
      (parsedRaw[0] === null || typeof parsedRaw[0] !== 'object')
    ) {
      for (let idx = 0; idx < parsedRaw.length; idx++) {
        const r = Math.floor(idx / CARO_BOARD_SIZE)
        const c = idx % CARO_BOARD_SIZE
        board[r][c] = parseCellMark(parsedRaw[idx], player1Id, player2Id, explicitXPlayerId)
      }
      return { board, inferredLastMove }
    }

    // 3. Danh sách các nước đi dạng object [{ row, col, symbol/mark/player_id }, ...]
    if (parsedRaw.length > 0 && typeof parsedRaw[0] === 'object' && parsedRaw[0] !== null) {
      for (let i = 0; i < parsedRaw.length; i++) {
        const item = parsedRaw[i] as Record<string, unknown>
        const r = Number(item.row ?? item.r ?? -1)
        const c = Number(item.col ?? item.c ?? -1)
        if (isValidCaroCoord(r, c)) {
          const fallbackMark: CaroMark = i % 2 === 0 ? 'X' : 'O'
          const m =
            parseCellMark(
              item.symbol ?? item.mark ?? item.piece ?? item.player_id,
              player1Id,
              player2Id,
              explicitXPlayerId,
            ) ?? fallbackMark
          board[r][c] = m
          inferredLastMove = { row: r, col: c }
        }
      }
      return { board, inferredLastMove }
    }
  }

  // Fallback nếu bàn cờ được lưu ở cột `moves` / `move_history`
  if (Array.isArray(rawMoves)) {
    for (let i = 0; i < rawMoves.length; i++) {
      const item = rawMoves[i] as Record<string, unknown>
      if (!item || typeof item !== 'object') continue
      const r = Number(item.row ?? item.r ?? -1)
      const c = Number(item.col ?? item.c ?? -1)
      if (isValidCaroCoord(r, c)) {
        const fallbackMark: CaroMark = i % 2 === 0 ? 'X' : 'O'
        const m =
          parseCellMark(
            item.symbol ?? item.mark ?? item.piece ?? item.player_id,
            player1Id,
            player2Id,
            explicitXPlayerId,
          ) ?? fallbackMark
        board[r][c] = m
        inferredLastMove = { row: r, col: c }
      }
    }
  }

  return { board, inferredLastMove }
}

export function normalizeCaroMatchRow(row: Record<string, unknown>): CaroOnlineMatch {
  const roomCodeRaw = row.room_code
  const roomCode =
    roomCodeRaw !== null && roomCodeRaw !== undefined && String(roomCodeRaw).trim() !== ''
      ? String(roomCodeRaw).trim().toUpperCase()
      : null

  const isPrivate = Boolean(roomCode && !roomCode.startsWith('QM'))

  const player1Id = String(row.player1_id ?? '')
  const player2Id = row.player2_id ? String(row.player2_id) : null

  const player1Score = toIntOrZero(
    row.player1_score ?? row.player1_wins ?? row.p1_score ?? row.p1_wins,
  )
  const player2Score = toIntOrZero(
    row.player2_score ?? row.player2_wins ?? row.p2_score ?? row.p2_wins,
  )

  const rawRound = Number(row.round_number ?? row.current_round ?? row.round ?? 0)
  const roundNumber =
    Number.isFinite(rawRound) && rawRound >= 1
      ? Math.floor(rawRound)
      : Math.min(3, player1Score + player2Score + 1)

  const player1Rps = parseRpsChoice(row.player1_rps ?? row.p1_rps)
  const player2Rps = parseRpsChoice(row.player2_rps ?? row.p2_rps)

  const explicitXIdRaw =
    row.x_player_id ?? row.first_player_id ?? row.round_starter_id ?? row.starter_id ?? row.rps_winner_id
  const explicitXPlayerId = explicitXIdRaw ? String(explicitXIdRaw) : null

  const { board, inferredLastMove } = parseBoard15x15(
    row.board ?? row.board_state ?? row.grid,
    row.moves ?? row.move_history,
    player1Id,
    player2Id,
    explicitXPlayerId,
  )

  const { countX, countO } = countCaroStones(board)

  // Xác định chính xác người đang tới lượt và người cầm quân X ở ván hiện tại
  const rawTurn =
    row.current_turn ?? row.turn_player_id ?? row.current_player_id ?? row.active_player_id ?? null
  const rawTurnStr = rawTurn !== null && rawTurn !== undefined ? String(rawTurn).trim() : ''

  let xPlayerId: string | null = explicitXPlayerId
  let currentTurnPlayerId: string | null = null

  if (rawTurnStr && (rawTurnStr === player1Id || rawTurnStr === player2Id)) {
    currentTurnPlayerId = rawTurnStr
    if (!xPlayerId && player2Id) {
      const otherPlayerId = rawTurnStr === player1Id ? player2Id : player1Id
      xPlayerId = countX === countO ? rawTurnStr : otherPlayerId
    }
  } else if (rawTurnStr.toUpperCase() === 'X' || rawTurnStr === '1') {
    if (!xPlayerId) xPlayerId = player1Id
    currentTurnPlayerId = xPlayerId
  } else if (rawTurnStr.toUpperCase() === 'O' || rawTurnStr === '2') {
    if (!xPlayerId) xPlayerId = player1Id
    currentTurnPlayerId = xPlayerId === player1Id ? player2Id : player1Id
  } else if (xPlayerId && player2Id) {
    const oPlayerId = xPlayerId === player1Id ? player2Id : player1Id
    currentTurnPlayerId = countX === countO ? xPlayerId : oPlayerId
  }

  // Xác định trạng thái trận đấu
  const rawStatus = String(row.status ?? 'waiting').trim().toLowerCase()
  let status: CaroOnlineStatus = 'waiting'

  if (rawStatus === 'cancelled' || rawStatus === 'abandoned') {
    status = 'cancelled'
  } else if (rawStatus === 'finished' || rawStatus === 'completed' || player1Score >= 2 || player2Score >= 2) {
    status = 'finished'
  } else if (!player2Id || rawStatus === 'waiting') {
    status = player2Id ? (currentTurnPlayerId ? 'playing' : 'rps') : 'waiting'
  } else if (rawStatus === 'rps') {
    status = 'rps'
  } else if (rawStatus === 'playing' || rawStatus === 'active' || rawStatus === 'in_progress') {
    // Nếu ở Ván 1 chưa ai đánh và chưa xác định lượt đi đầu tiên -> vẫn đang ở bước Oẳn tù tì
    if (roundNumber === 1 && countX + countO === 0 && !currentTurnPlayerId && !xPlayerId) {
      status = 'rps'
    } else {
      status = 'playing'
    }
  }

  // Tọa độ nước đi cuối cùng (nếu bảng có lưu trực tiếp)
  let lastMove: CaroCoord | null = inferredLastMove
  if (row.last_move && typeof row.last_move === 'object') {
    const lm = row.last_move as Record<string, unknown>
    const lr = Number(lm.row ?? lm.r ?? -1)
    const lc = Number(lm.col ?? lm.c ?? -1)
    if (isValidCaroCoord(lr, lc)) {
      lastMove = { row: lr, col: lc }
    }
  } else if (row.last_move_row !== undefined && row.last_move_col !== undefined) {
    const lr = Number(row.last_move_row)
    const lc = Number(row.last_move_col)
    if (isValidCaroCoord(lr, lc)) {
      lastMove = { row: lr, col: lc }
    }
  } else if (row.last_row !== undefined && row.last_col !== undefined) {
    const lr = Number(row.last_row)
    const lc = Number(row.last_col)
    if (isValidCaroCoord(lr, lc)) {
      lastMove = { row: lr, col: lc }
    }
  }

  let winnerId = row.winner_id ? String(row.winner_id) : null
  if (!winnerId && status === 'finished') {
    if (player1Score > player2Score) winnerId = player1Id
    else if (player2Score > player1Score) winnerId = player2Id
  }

  const winReason =
    row.win_reason !== null && row.win_reason !== undefined && String(row.win_reason).trim() !== ''
      ? String(row.win_reason)
      : null

  const isTimeoutWin = Boolean(winReason && winReason.toLowerCase().includes('timeout'))

  const turnStartedRaw = row.turn_started_at ?? row.last_move_at ?? row.updated_at ?? null
  const turnStartedAt =
    turnStartedRaw !== null && turnStartedRaw !== undefined && String(turnStartedRaw).trim() !== ''
      ? String(turnStartedRaw)
      : null

  const createdAt =
    row.created_at !== null && row.created_at !== undefined && String(row.created_at).trim() !== ''
      ? String(row.created_at)
      : null

  return {
    id: String(row.id ?? ''),
    roomCode,
    isPrivate,
    status,
    player1Id,
    player2Id,
    player1Score,
    player2Score,
    roundNumber,
    player1Rps,
    player2Rps,
    xPlayerId,
    currentTurnPlayerId,
    board,
    lastMove,
    turnStartedAt,
    winnerId,
    winReason,
    isTimeoutWin,
    createdAt,
  }
}

export async function fetchCaroProfileByUserId(userId: string): Promise<PlayerProfile | null> {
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

export async function fetchCaroMatchById(matchId: string): Promise<CaroOnlineMatch | null> {
  if (!supabase || !matchId) return null
  const { data, error } = await supabase
    .from('caro_matches')
    .select('*')
    .eq('id', matchId)
    .maybeSingle()
  if (error || !data) return null
  return normalizeCaroMatchRow(data as Record<string, unknown>)
}

async function insertWaitingCaroMatch(params: {
  userId: string
  isPrivate: boolean
}): Promise<CaroOnlineMatch> {
  if (!supabase) {
    throw new Error('Chưa cấu hình kết nối Supabase.')
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const roomCode = params.isPrivate ? generatePrivateRoomCode() : generateCaroQuickCode()

    const { data, error } = await supabase
      .from('caro_matches')
      .insert({
        room_code: roomCode,
        status: 'waiting',
        player1_id: params.userId,
      })
      .select('*')
      .single()

    if (!error && data) {
      return normalizeCaroMatchRow(data as Record<string, unknown>)
    }

    if (error?.code === '23505' || error?.message?.toLowerCase().includes('duplicate')) {
      continue
    }

    throw new Error(error?.message ?? 'Không thể tạo phòng Cờ Caro mới.')
  }

  throw new Error('Không thể khởi tạo phòng Cờ Caro trên máy chủ.')
}

async function joinCaroMatchAsPlayer2(
  rawWaitingRow: Record<string, unknown>,
  userId: string,
): Promise<CaroOnlineMatch | null> {
  if (!supabase) return null

  const matchId = String(rawWaitingRow.id ?? '')
  if (!matchId) return null

  // Thử chuyển sang trạng thái 'rps' trước để 2 người chơi Oẳn tù tì; nếu DB giới hạn status thì chuyển 'playing'
  const statusesToTry: Array<'rps' | 'playing'> = ['rps', 'playing']

  for (const nextStatus of statusesToTry) {
    const payload: Record<string, unknown> = {
      player2_id: userId,
      status: nextStatus,
    }
    if ('turn_started_at' in rawWaitingRow) {
      payload.turn_started_at = new Date().toISOString()
    }

    const { data, error } = await supabase
      .from('caro_matches')
      .update(payload)
      .eq('id', matchId)
      .eq('status', 'waiting')
      .is('player2_id', null)
      .select('*')
      .maybeSingle()

    if (!error && data) {
      return normalizeCaroMatchRow(data as Record<string, unknown>)
    }

    // Nếu lỗi check constraint trên `status`, thử ngay giá trị kế tiếp ('playing')
    if (
      error &&
      (error.code === '23514' || error.message.toLowerCase().includes('check constraint'))
    ) {
      continue
    }

    break
  }

  return null
}

/**
 * Tìm trận nhanh Cờ Caro Online 1v1
 */
export async function findOrCreateCaroQuickMatch(userId: string): Promise<CaroOnlineMatch> {
  if (!supabase) {
    throw new Error('Chưa cấu hình kết nối Supabase.')
  }

  const cutoffMs = Date.now() - 15 * 60 * 1000

  const { data: waitingRows } = await supabase
    .from('caro_matches')
    .select('*')
    .eq('status', 'waiting')
    .is('player2_id', null)
    .neq('player1_id', userId)
    .limit(25)

  if (waitingRows && waitingRows.length > 0) {
    const rawList = waitingRows as Array<Record<string, unknown>>
    const candidates = rawList
      .map((raw) => ({ raw, norm: normalizeCaroMatchRow(raw) }))
      .filter(({ norm }) => !norm.isPrivate)

    candidates.sort((a, b) => {
      if (!a.norm.createdAt || !b.norm.createdAt) return 0
      return new Date(a.norm.createdAt).getTime() - new Date(b.norm.createdAt).getTime()
    })

    for (const { raw, norm } of candidates) {
      if (norm.createdAt) {
        const createdTime = new Date(norm.createdAt).getTime()
        if (Number.isFinite(createdTime) && createdTime < cutoffMs) {
          continue
        }
      }

      const joined = await joinCaroMatchAsPlayer2(raw, userId)
      if (joined) {
        return joined
      }
    }
  }

  return insertWaitingCaroMatch({ userId, isPrivate: false })
}

/**
 * Tạo phòng riêng Cờ Caro có mã 6 ký tự
 */
export async function createPrivateCaroMatch(userId: string): Promise<CaroOnlineMatch> {
  return insertWaitingCaroMatch({ userId, isPrivate: true })
}

/**
 * Nhập mã phòng 6 ký tự để vào đấu Cờ Caro cùng bạn bè
 */
export async function joinCaroMatchByRoomCode(
  userId: string,
  rawCode: string,
): Promise<CaroOnlineMatch> {
  if (!supabase) {
    throw new Error('Chưa cấu hình kết nối Supabase.')
  }

  const cleanCode = rawCode.trim().toUpperCase()
  if (cleanCode.length !== 6) {
    throw new Error('Mã phòng phải gồm đúng 6 ký tự.')
  }

  const { data: rows, error } = await supabase
    .from('caro_matches')
    .select('*')
    .eq('room_code', cleanCode)
    .limit(10)

  if (error || !rows || rows.length === 0) {
    throw new Error(`Không tìm thấy phòng Cờ Caro có mã "${cleanCode}".`)
  }

  const mapped = (rows as Array<Record<string, unknown>>).map((raw) => ({
    raw,
    norm: normalizeCaroMatchRow(raw),
  }))

  mapped.sort((a, b) => {
    if (!a.norm.createdAt || !b.norm.createdAt) return 0
    return new Date(b.norm.createdAt).getTime() - new Date(a.norm.createdAt).getTime()
  })

  const waitingEntry = mapped.find(
    ({ norm }) => norm.status === 'waiting' && !norm.player2Id,
  )

  if (!waitingEntry) {
    throw new Error(`Phòng "${cleanCode}" đã đủ người chơi hoặc đã kết thúc.`)
  }

  if (waitingEntry.norm.player1Id === userId) {
    return waitingEntry.norm
  }

  const joined = await joinCaroMatchAsPlayer2(waitingEntry.raw, userId)
  if (!joined) {
    throw new Error('Phòng vừa được người chơi khác tham gia. Vui lòng thử lại.')
  }

  return joined
}

export async function cancelWaitingCaroMatch(matchId: string, userId: string): Promise<void> {
  if (!supabase || !matchId) return

  const { error } = await supabase
    .from('caro_matches')
    .delete()
    .eq('id', matchId)
    .eq('player1_id', userId)
    .eq('status', 'waiting')

  if (error) {
    await supabase
      .from('caro_matches')
      .update({ status: 'cancelled' })
      .eq('id', matchId)
      .eq('player1_id', userId)
      .eq('status', 'waiting')
  }
}

/**
 * Gửi lựa chọn Oẳn tù tì (`rock` | `paper` | `scissors`) qua RPC `submit_caro_rps`
 */
export async function submitCaroRpsRpc(
  matchId: string,
  choice: RpsChoice,
): Promise<{ match: CaroOnlineMatch | null; errorMessage: string | null }> {
  if (!supabase) {
    return { match: null, errorMessage: 'Chưa kết nối Supabase.' }
  }

  let rpcErrMsg: string | null = null
  const { error } = await supabase.rpc('submit_caro_rps', {
    p_match_id: matchId,
    p_choice: choice,
  })

  if (error) {
    if (error.message.includes('p_choice') || error.message.includes('submit_caro_rps')) {
      const retry = await supabase.rpc('submit_caro_rps', {
        p_match_id: matchId,
        p_rps: choice,
      })
      if (retry.error) {
        rpcErrMsg = retry.error.message
      }
    } else {
      rpcErrMsg = error.message
    }
  }

  const fresh = await fetchCaroMatchById(matchId)
  return { match: fresh, errorMessage: rpcErrMsg }
}

/**
 * Đánh một nước cờ tại ô `(row, col)` qua RPC `make_caro_move`
 */
export async function makeCaroMoveRpc(params: {
  matchId: string
  row: number
  col: number
}): Promise<{ match: CaroOnlineMatch | null; errorMessage: string | null }> {
  if (!supabase) {
    return { match: null, errorMessage: 'Chưa kết nối Supabase.' }
  }

  let rpcErrMsg: string | null = null
  const { error } = await supabase.rpc('make_caro_move', {
    p_match_id: params.matchId,
    p_row: params.row,
    p_col: params.col,
  })

  if (error) {
    if (error.message.includes('p_row') || error.message.includes('make_caro_move')) {
      const flatIndex = params.row * CARO_BOARD_SIZE + params.col
      const retry = await supabase.rpc('make_caro_move', {
        p_match_id: params.matchId,
        p_cell_index: flatIndex,
      })
      if (retry.error) {
        rpcErrMsg = retry.error.message
      }
    } else {
      rpcErrMsg = error.message
    }
  }

  const fresh = await fetchCaroMatchById(params.matchId)
  return { match: fresh, errorMessage: rpcErrMsg }
}

/**
 * Xử thắng khi đối thủ treo máy quá 60 giây trong lượt của họ qua RPC `claim_caro_timeout`
 */
export async function claimCaroTimeoutRpc(matchId: string): Promise<CaroOnlineMatch | null> {
  if (!supabase || !matchId) return null

  const { error } = await supabase.rpc('claim_caro_timeout', {
    p_match_id: matchId,
  })

  if (error) {
    console.warn('[claim_caro_timeout error]:', error.message)
  }

  return fetchCaroMatchById(matchId)
}

/**
 * Lắng nghe trực tiếp thay đổi của phòng Cờ Caro qua Supabase Realtime (`postgres_changes`)
 */
export function subscribeToCaroMatchRealtime(
  matchId: string,
  onMatchUpdate: (match: CaroOnlineMatch) => void,
): () => void {
  if (!supabase || !matchId) return () => {}

  let active = true

  const channel = supabase
    .channel(`caro_match_${matchId}_${Math.random().toString(36).slice(2, 6)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'caro_matches',
        filter: `id=eq.${matchId}`,
      },
      (payload) => {
        if (!active) return
        if (payload.new && typeof payload.new === 'object' && Object.keys(payload.new).length > 0) {
          onMatchUpdate(normalizeCaroMatchRow(payload.new as Record<string, unknown>))
        }
      },
    )
    .subscribe()

  const pollTimer = window.setInterval(() => {
    if (!active) return
    void fetchCaroMatchById(matchId).then((fresh) => {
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
