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
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FFFDF9] p-3.5 shadow-xs">
      {/* Đồng hồ lớn Speedcubing */}
      <div
        className={`flex flex-col items-center justify-center rounded-2xl border px-4 py-4 text-center transition ${
          phase === 'ready'
            ? 'border-teal-400 bg-teal-50/70'
            : phase === 'running'
              ? 'border-amber-400 bg-[#FFFDF9] shadow-xs'
              : phase === 'finished'
                ? 'border-amber-400 bg-amber-50/60'
                : 'border-[#E6DFD3] bg-[#FAF6EE]'
        }`}
      >
        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase">
          <Clock className="h-3.5 w-3.5 text-amber-600" />
          <span className="text-stone-600">
            Freeplay Timer • {cubeSize}×{cubeSize} (+{baseXp} XP)
          </span>
        </div>

        <div
          className={`font-mono text-4xl font-black tracking-wider sm:text-5xl ${
            phase === 'ready'
              ? 'text-teal-700'
              : phase === 'running'
                ? 'text-stone-900'
                : phase === 'finished'
                  ? 'text-amber-700'
                  : 'text-stone-700'
          }`}
        >
          {formatTimerMs(elapsedMs)}
        </div>

        <div className="mt-2 text-xs font-medium">
          {phase === 'idle' && (
            <span className="text-stone-600">
              Bấm <strong className="text-amber-700">New Scramble</strong> để chuẩn bị lượt tính giờ mới
            </span>
          )}
          {phase === 'scrambling' && (
            <span className="animate-pulse font-bold text-amber-700">
              Đang xáo {scrambleLen} bước chuẩn WCA...
            </span>
          )}
          {phase === 'ready' && (
            <span className="font-bold text-teal-800">
              Sẵn sàng! Tự động đếm ngay khi bạn xoay bước đầu tiên
            </span>
          )}
          {phase === 'running' && (
            <span className="font-semibold text-stone-700">
              Đang giải ({playerMoves} bước) — tự dừng khi hoàn chỉnh 6 mặt
            </span>
          )}
          {phase === 'finished' && (
            <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-800">
              {isNewPb && <Trophy className="h-4 w-4 text-amber-600" />}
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
              <div className="flex items-center justify-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
                <span>Đang đồng bộ thành tích &amp; cộng thưởng XP...</span>
              </div>
            ) : lastReward ? (
              <div
                className={`flex flex-col gap-1.5 rounded-xl border p-3 text-left ${
                  lastReward.isNewSr
                    ? 'border-amber-400 bg-gradient-to-r from-amber-50 via-[#FFFDF9] to-teal-50 shadow-xs'
                    : lastReward.isNewPb
                      ? 'border-amber-300 bg-amber-50/80'
                      : 'border-teal-300 bg-teal-50/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-teal-800">
                    <Sparkles className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>Chúc mừng! Nhận +{lastReward.xpEarned} XP</span>
                  </span>
                  <span className="rounded-full border border-[#E6DFD3] bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800">
                    Lv.{lastReward.newLevel} • {lastReward.newTotalXp} XP
                  </span>
                </div>

                {lastReward.isNewSr && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
                    <Crown className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>PHÁ KỶ LỤC SERVER (SR +250 XP)!</span>
                  </div>
                )}

                {lastReward.isNewPb && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-100/80 px-2.5 py-1 text-xs font-bold text-teal-900">
                    <Trophy className="h-4 w-4 shrink-0 text-teal-700" />
                    <span>PHÁ KỶ LỤC CÁ NHÂN (PB +50 XP)!</span>
                  </div>
                )}

                {lastReward.leveledUp && (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                    <ArrowUpCircle className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>Thăng cấp thành công lên Level {lastReward.newLevel}!</span>
                  </div>
                )}
              </div>
            ) : (
              !isLoggedIn && (
                <div className="rounded-xl border border-[#E6DFD3] bg-white px-3 py-2 text-[11px] text-stone-600">
                  Bạn đang chơi chế độ Khách. Đăng nhập Google trên thanh trên cùng để nhận{' '}
                  <strong className="text-amber-700">+{baseXp} XP</strong> và ghi danh lên Bảng xếp hạng!
                </div>
              )
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onNewScramble}
          className="mt-3 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.98] sm:text-sm"
        >
          <Shuffle className="h-4 w-4 shrink-0" />
          <span>New Scramble ({scrambleLen} bước chuẩn WCA)</span>
        </button>

        {scrambleText && (
          <div className="mt-2.5 w-full rounded-lg border border-[#E6DFD3] bg-white px-2.5 py-1.5 text-left font-mono text-[11px] leading-relaxed text-stone-700">
            <span className="mr-1.5 font-sans text-[10px] font-extrabold text-amber-700 uppercase">
              Scramble:
            </span>
            {scrambleText}
          </div>
        )}
      </div>

      {/* Thống kê PB / Ao5 / Ao12 */}
      <div className="grid grid-cols-3 gap-2">
        <div className="flex flex-col items-center rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-bold text-amber-700 uppercase">
            <Trophy className="h-3 w-3 text-amber-600" />
            <span>PB</span>
          </div>
          <div className="mt-1 font-mono text-sm font-black text-stone-800">
            {stats.pbMs !== null ? formatTimerMs(stats.pbMs) : '--:--.--'}
          </div>
        </div>

        <div className="flex flex-col items-center rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-bold text-teal-700 uppercase">
            <Flame className="h-3 w-3 text-teal-600" />
            <span>Ao5</span>
          </div>
          <div className="mt-1 font-mono text-sm font-black text-stone-800">
            {stats.ao5Ms !== null ? formatTimerMs(stats.ao5Ms) : '--:--.--'}
          </div>
        </div>

        <div className="flex flex-col items-center rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-bold text-stone-600 uppercase">
            <Award className="h-3 w-3 text-amber-600" />
            <span>Ao12</span>
          </div>
          <div className="mt-1 font-mono text-sm font-black text-stone-800">
            {stats.ao12Ms !== null ? formatTimerMs(stats.ao12Ms) : '--:--.--'}
          </div>
        </div>
      </div>

      {/* Danh sách lịch sử các lượt giải gần đây */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-stone-700">
            Lịch sử thiết bị {cubeSize}×{cubeSize} ({solves.length} lượt)
          </span>
          {solves.length > 0 && (
            <button
              type="button"
              onClick={onClearSolves}
              className="flex items-center gap-1 text-[11px] font-semibold text-stone-500 transition hover:text-rose-600"
            >
              <Trash2 className="h-3 w-3" />
              <span>Xóa tất cả</span>
            </button>
          )}
        </div>

        {solves.length === 0 ? (
          <div className="rounded-xl border border-[#EFE8DC] bg-[#FAF6EE] px-3 py-3 text-center text-xs text-stone-500 italic">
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
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-[#E6DFD3] bg-[#FAF6EE] text-stone-800'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-6 font-mono text-[11px] text-stone-500">
                      #{solveNumber}
                    </span>
                    <span className="font-mono font-bold">{formatTimerMs(item.timeMs)}</span>
                    {isBest && (
                      <span className="rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        PB
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-stone-500">{item.moveCount} bước</span>
                    <button
                      type="button"
                      onClick={() => onDeleteSolve(item.id)}
                      title="Xóa lượt giải này"
                      className="rounded p-0.5 text-stone-400 transition hover:bg-stone-200/70 hover:text-rose-600"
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
