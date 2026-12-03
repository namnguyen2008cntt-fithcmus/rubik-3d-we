import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Gauge,
  Pause,
  Play,
  SkipBack,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { CubeSize, SolveResult, SolverMode } from '../../../lib/cube'

interface GuidedSolverPanelProps {
  cubeSize: CubeSize
  solverMode: SolverMode
  onChangeSolverMode: (mode: SolverMode) => void
  onSolve: () => void
  canSolve: boolean
  isSolvingCompute: boolean
  solveError: string | null
  solution: SolveResult | null
  stepCursor: number
  isPlaying: boolean
  isEngineBusy: boolean
  speedMultiplier: number
  onChangeSpeed: (speed: number) => void
  onPrevStep: () => void
  onNextStep: () => void
  onTogglePlay: () => void
  onRestartSolution: () => void
}

export function GuidedSolverPanel({
  cubeSize,
  solverMode,
  onChangeSolverMode,
  onSolve,
  canSolve,
  isSolvingCompute,
  solveError,
  solution,
  stepCursor,
  isPlaying,
  isEngineBusy,
  speedMultiplier,
  onChangeSpeed,
  onPrevStep,
  onNextStep,
  onTogglePlay,
  onRestartSolution,
}: GuidedSolverPanelProps) {
  const activeTokenRef = useRef<HTMLSpanElement | null>(null)

  useEffect(() => {
    activeTokenRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    })
  }, [stepCursor])

  const totalSteps = solution?.steps.length ?? 0
  const isFinished = solution !== null && !solution.alreadySolved && stepCursor >= totalSteps
  const currentStep =
    solution && totalSteps > 0
      ? solution.steps[Math.min(stepCursor, totalSteps - 1)]
      : null

  const getButtonLabel = () => {
    if (isSolvingCompute) return `Đang tính lời giải ${cubeSize}×${cubeSize}...`
    if (cubeSize === 2) return 'Giải Rubik 2×2 (IDA* Tối ưu ≤ 11 bước)'
    if (cubeSize === 4) return 'Giải Rubik 4×4 (Reduction + Parity)'
    return solverMode === 'cfop'
      ? 'Giải Rubik 3×3 (Cross → F2L → OLL → PLL)'
      : 'Giải Rubik 3×3 (Kociemba ~20 bước)'
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3.5 backdrop-blur-md">
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-200 uppercase">
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
            <span>Hướng dẫn giải {cubeSize}×{cubeSize}</span>
          </div>
          {solution && totalSteps > 0 && (
            <span className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-300">
              {stepCursor}/{totalSteps} bước
            </span>
          )}
        </div>

        {/* Tuỳ chọn phương pháp theo từng loại khối */}
        {cubeSize === 3 ? (
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-1">
            <button
              type="button"
              onClick={() => onChangeSolverMode('cfop')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                solverMode === 'cfop'
                  ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-500/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">CFOP 4 giai đoạn</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSolverMode('optimal')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                solverMode === 'optimal'
                  ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Tối ưu ngắn nhất</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
            <Cpu className="h-4 w-4 shrink-0 text-cyan-400" />
            <span>
              {cubeSize === 2
                ? 'Thuật toán IDA* tìm lời giải ngắn nhất cho 8 viên góc khối 2×2.'
                : 'Phương pháp Reduction 4 giai đoạn: Gom 6 tâm → Ghép 12 cạnh → Giải 3×3 → Xử lý OLL/PLL Parity.'}
            </span>
          </div>
        )}

        <button
          type="button"
          disabled={!canSolve || isSolvingCompute}
          onClick={onSolve}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:from-emerald-400 hover:to-cyan-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Wand2 className="h-4 w-4 shrink-0" />
          <span className="truncate">{getButtonLabel()}</span>
        </button>
      </div>

      {solveError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {solveError}
        </div>
      )}

      {solution?.alreadySolved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-xs font-medium text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Khối Rubik {cubeSize}×{cubeSize} hiện đã hoàn chỉnh 6 mặt! Hãy bấm Scramble hoặc Nhập màu để thử giải.
          </span>
        </div>
      )}

      {solution && !solution.alreadySolved && totalSteps > 0 && (
        <div className="flex min-w-0 flex-col gap-3">
          <div className="rounded-xl border border-cyan-500/35 bg-slate-950/90 p-3">
            {isFinished ? (
              <div className="flex items-center gap-2.5 text-emerald-300">
                <Sparkles className="h-5 w-5 shrink-0 text-emerald-400" />
                <div>
                  <div className="text-sm font-bold">
                    Hoàn tất giải khối {cubeSize}×{cubeSize}!
                  </div>
                  <div className="text-xs text-slate-400">
                    Đã thực hiện trọn vẹn {totalSteps} bước công thức.
                  </div>
                </div>
              </div>
            ) : (
              currentStep && (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-cyan-400">
                      {currentStep.phaseTitle}
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-slate-200">
                      {currentStep.subGoal}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      👉 {currentStep.moveExplanation}
                    </div>
                  </div>
                  <div className="flex h-12 min-w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-cyan-400/60 bg-cyan-500/20 px-2 font-mono text-base font-black text-cyan-200 shadow-inner">
                    {currentStep.token}
                  </div>
                </div>
              )
            )}

            <div className="mt-3 grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={onRestartSolution}
                disabled={stepCursor === 0 && !isPlaying}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <SkipBack className="h-3.5 w-3.5" />
                <span>Đầu</span>
              </button>

              <button
                type="button"
                onClick={onPrevStep}
                disabled={stepCursor === 0 || isEngineBusy || isPlaying}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-500/50 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Trước</span>
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                disabled={isFinished}
                className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  isPlaying
                    ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                    : 'border-cyan-400/70 bg-cyan-500/25 text-cyan-100 hover:bg-cyan-500/35'
                }`}
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>Dừng</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>Tự chạy</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onNextStep}
                disabled={isFinished || isEngineBusy || isPlaying}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>Tiếp</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-2.5 flex items-center gap-2.5 border-t border-slate-800/80 pt-2.5 text-xs">
              <div className="flex shrink-0 items-center gap-1 text-slate-400">
                <Gauge className="h-3.5 w-3.5 text-cyan-400" />
                <span>Tốc độ:</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={3}
                step={0.25}
                value={speedMultiplier}
                onChange={(e) => onChangeSpeed(Number(e.target.value))}
                className="h-1.5 flex-1 cursor-pointer accent-cyan-400"
              />
              <span className="w-9 shrink-0 text-right font-mono text-[11px] font-bold text-cyan-300">
                {speedMultiplier.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}x
              </span>
            </div>
          </div>

          <div className="flex max-h-[290px] flex-col gap-2.5 overflow-y-auto pr-1">
            {solution.phases.map((phase) => (
              <div
                key={phase.id}
                className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/65 p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-100">{phase.title}</span>
                  <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                    {phase.moveCount} bước
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-400">{phase.summary}</p>

                <div className="flex flex-col gap-2">
                  {phase.subGroups.map((group, gIdx) => (
                    <div
                      key={`${phase.id}-${gIdx}`}
                      className="rounded-lg border border-slate-800/90 bg-slate-900/70 p-2"
                    >
                      <div className="text-[11px] font-semibold text-slate-300">{group.title}</div>
                      <div className="mb-1.5 text-[10px] text-slate-400">{group.explanation}</div>
                      <div className="flex flex-wrap gap-1">
                        {group.stepIndices.map((idx) => {
                          const step = solution.steps[idx]
                          const isDone = idx < stepCursor
                          const isCurrent = idx === stepCursor && !isFinished
                          return (
                            <span
                              key={idx}
                              ref={isCurrent ? activeTokenRef : null}
                              className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-xs font-bold transition ${
                                isCurrent
                                  ? 'scale-105 bg-cyan-500 text-slate-950 shadow-sm shadow-cyan-400/50 ring-2 ring-cyan-300'
                                  : isDone
                                    ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                                    : 'border border-slate-700/80 bg-slate-800 text-slate-200'
                              }`}
                            >
                              {step.token}
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
