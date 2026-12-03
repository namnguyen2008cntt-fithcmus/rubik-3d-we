import {
  ArrowUpCircle,
  Award,
  Clock,
  Crown,
  Flame,
  Loader2,
  Shuffle,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react'
import { WCA_SCRAMBLE_LENGTH, computeFreeplayStats, formatTimerMs } from '../../../lib/cube'
import type { CubeSize, FreeplaySolveRecord } from '../../../lib/cube'
import { RUBIK_BASE_XP } from '../../../lib/supabase'
import type { SubmitScoreReward } from '../../../lib/supabase'
import type { FreeplayTimerPhase } from './CubeCanvas'

interface FreeplayTimerPanelProps {
  cubeSize: CubeSize
  phase: FreeplayTimerPhase
  elapsedMs: number
  playerMoves: number
  scrambleText: string
  isNewPb: boolean
  solves: FreeplaySolveRecord[]
  isLoggedIn: boolean
  isSubmittingScore: boolean
  lastReward: SubmitScoreReward | null
  onNewScramble: () => void
  onDeleteSolve: (id: string) => void
  onClearSolves: () => void
}

export function FreeplayTimerPanel({
  cubeSize,
  phase,
  elapsedMs,
  playerMoves,
  scrambleText,
  isNewPb,
  solves,
  isLoggedIn,
  isSubmittingScore,
  lastReward,
  onNewScramble,
  onDeleteSolve,
  onClearSolves,
}: FreeplayTimerPanelProps) {
  const stats = computeFreeplayStats(solves)
  const scrambleLen = WCA_SCRAMBLE_LENGTH[cubeSize]
  const baseXp = RUBIK_BASE_XP[cubeSize]

  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3.5 backdrop-blur-md">
      {/* Đồng hồ lớn Speedcubing */}
      <div
        className={`flex flex-col items-center justify-center rounded-2xl border px-4 py-4 text-center transition ${
          phase === 'ready'
            ? 'border-emerald-500/50 bg-emerald-950/25 shadow-inner shadow-emerald-500/10'
            : phase === 'running'
              ? 'border-cyan-500/50 bg-slate-950/90 shadow-inner shadow-cyan-500/10'
              : phase === 'finished'
                ? 'border-amber-500/50 bg-amber-950/20'
                : 'border-slate-800 bg-slate-950/80'
        }`}
      >
        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase">
          <Clock className="h-3.5 w-3.5 text-cyan-400" />
          <span className="text-slate-400">
            Freeplay Timer • {cubeSize}×{cubeSize} (+{baseXp} XP cơ bản)
          </span>
        </div>

        <div
          className={`font-mono text-4xl font-black tracking-wider sm:text-5xl ${
            phase === 'ready'
              ? 'text-emerald-400'
              : phase === 'running'
                ? 'text-white'
                : phase === 'finished'
                  ? 'text-amber-300'
                  : 'text-slate-300'
          }`}
        >
          {formatTimerMs(elapsedMs)}
        </div>

        <div className="mt-2 text-xs font-medium">
          {phase === 'idle' && (
            <span className="text-slate-400">
              Bấm <strong className="text-cyan-300">New Scramble</strong> để chuẩn bị lượt tính giờ mới
            </span>
          )}
          {phase === 'scrambling' && (
            <span className="animate-pulse text-cyan-300">
              Đang xáo {scrambleLen} bước chuẩn WCA...
            </span>
          )}
          {phase === 'ready' && (
            <span className="font-semibold text-emerald-300">
              Sẵn sàng! Tự động đếm ngay khi bạn xoay bước đầu tiên
            </span>
          )}
          {phase === 'running' && (
            <span className="text-cyan-200">
              Đang giải ({playerMoves} bước) — tự dừng khi hoàn chỉnh 6 mặt
            </span>
          )}
          {phase === 'finished' && (
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
              {isNewPb && <Trophy className="h-4 w-4 text-amber-400" />}
              {isNewPb
                ? `Kỷ lục cá nhân mới! (${playerMoves} bước)`
                : `Hoàn thành trong ${playerMoves} bước!`}
            </span>
          )}
        </div>

        {/* Thẻ thông báo thưởng XP / PB (+50 XP) / SR (+250 XP) từ Supabase */}
        {phase === 'finished' && (
          <div className="mt-3 w-full">
            {isSubmittingScore ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                <span>Đang đồng bộ thành tích &amp; cộng thưởng XP lên Server...</span>
              </div>
            ) : lastReward ? (
              <div
                className={`flex flex-col gap-1.5 rounded-xl border p-3 text-left ${
                  lastReward.isNewSr
                    ? 'border-fuchsia-400/70 bg-gradient-to-r from-fuchsia-950/70 via-purple-950/60 to-cyan-950/70 shadow-lg shadow-fuchsia-500/15'
                    : lastReward.isNewPb
                      ? 'border-amber-400/60 bg-gradient-to-r from-amber-950/60 to-emerald-950/50'
                      : 'border-emerald-500/40 bg-emerald-950/35'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                    <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>Chúc mừng! Nhận +{lastReward.xpEarned} XP</span>
                  </span>
                  <span className="rounded-full bg-slate-900/90 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-300">
                    Lv.{lastReward.newLevel} • {lastReward.newTotalXp} XP
                  </span>
                </div>

                {lastReward.isNewSr && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-fuchsia-400/50 bg-fuchsia-500/20 px-2.5 py-1 text-xs font-bold text-fuchsia-200">
                    <Crown className="h-4 w-4 shrink-0 text-amber-300" />
                    <span>PHÁ KỶ LỤC SERVER (SR +250 XP)!</span>
                  </div>
                )}

                {lastReward.isNewPb && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-200">
                    <Trophy className="h-4 w-4 shrink-0 text-amber-300" />
                    <span>PHÁ KỶ LỤC CÁ NHÂN (PB +50 XP)!</span>
                  </div>
                )}

                {lastReward.leveledUp && (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                    <ArrowUpCircle className="h-4 w-4 shrink-0 text-cyan-400" />
                    <span>Thăng cấp thành công lên Level {lastReward.newLevel}!</span>
                  </div>
                )}
              </div>
            ) : (
              !isLoggedIn && (
                <div className="rounded-xl border border-slate-800 bg-slate-900/75 px-3 py-2 text-[11px] text-slate-400">
                  Bạn đang chơi chế độ Khách. Đăng nhập Google trên thanh trên cùng để nhận{' '}
                  <strong className="text-cyan-300">+{baseXp} XP</strong> và ghi danh lên Bảng xếp hạng!
                </div>
              )
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onNewScramble}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-cyan-500/20 transition hover:from-cyan-400 hover:to-blue-500 active:scale-[0.98] sm:text-sm"
        >
          <Shuffle className="h-4 w-4 shrink-0" />
          <span>New Scramble ({scrambleLen} bước chuẩn WCA)</span>
        </button>

        {scrambleText && (
          <div className="mt-2.5 w-full rounded-lg border border-slate-800/90 bg-slate-900/80 px-2.5 py-1.5 text-left font-mono text-[11px] leading-relaxed text-slate-300">
            <span className="mr-1.5 font-sans text-[10px] font-bold text-cyan-400 uppercase">
              Scramble:
            </span>
            {scrambleText}
          </div>
        )}
      </div>

      {/* Thống kê PB / Ao5 / Ao12 */}
      <div className="grid grid-cols-3 gap-2">
        <div className="flex flex-col items-center rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-400 uppercase">
            <Trophy className="h-3 w-3" />
            <span>PB</span>
          </div>
          <div className="mt-1 font-mono text-sm font-extrabold text-slate-100">
            {stats.pbMs !== null ? formatTimerMs(stats.pbMs) : '--:--.--'}
          </div>
        </div>

        <div className="flex flex-col items-center rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-semibold text-cyan-400 uppercase">
            <Flame className="h-3 w-3" />
            <span>Ao5</span>
          </div>
          <div className="mt-1 font-mono text-sm font-extrabold text-slate-100">
            {stats.ao5Ms !== null ? formatTimerMs(stats.ao5Ms) : '--:--.--'}
          </div>
        </div>

        <div className="flex flex-col items-center rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400 uppercase">
            <Award className="h-3 w-3" />
            <span>Ao12</span>
          </div>
          <div className="mt-1 font-mono text-sm font-extrabold text-slate-100">
            {stats.ao12Ms !== null ? formatTimerMs(stats.ao12Ms) : '--:--.--'}
          </div>
        </div>
      </div>

      {/* Danh sách lịch sử các lượt giải gần đây */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-300">
            Lịch sử thiết bị {cubeSize}×{cubeSize} ({solves.length} lượt)
          </span>
          {solves.length > 0 && (
            <button
              type="button"
              onClick={onClearSolves}
              className="flex items-center gap-1 text-[11px] text-slate-400 transition hover:text-rose-400"
            >
              <Trash2 className="h-3 w-3" />
              <span>Xóa tất cả</span>
            </button>
          )}
        </div>

        {solves.length === 0 ? (
          <div className="rounded-xl border border-slate-800/70 bg-slate-950/50 px-3 py-3 text-center text-xs text-slate-500 italic">
            Chưa có lượt giải nào cho khối {cubeSize}×{cubeSize}.
          </div>
        ) : (
          <div className="flex max-h-[190px] flex-col gap-1.5 overflow-y-auto pr-1">
            {solves.map((item, idx) => {
              const solveNumber = solves.length - idx
              const isBest = stats.pbMs !== null && item.timeMs === stats.pbMs
              return (
                <div
                  key={item.id}
                  title={`Scramble: ${item.scramble}`}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                    isBest
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                      : 'border-slate-800 bg-slate-950/70 text-slate-200'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-6 font-mono text-[11px] text-slate-500">
                      #{solveNumber}
                    </span>
                    <span className="font-mono font-bold">{formatTimerMs(item.timeMs)}</span>
                    {isBest && (
                      <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        PB
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">{item.moveCount} bước</span>
                    <button
                      type="button"
                      onClick={() => onDeleteSolve(item.id)}
                      title="Xóa lượt giải này"
                      className="rounded p-0.5 text-slate-500 transition hover:bg-slate-800 hover:text-rose-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
