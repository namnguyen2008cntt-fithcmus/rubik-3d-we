/**
 * Bộ phát nhạc nền thư giãn (Background Music - BGM) toàn trang cho GamehubChildren.
 * Tổng hợp 100% bằng Web Audio API theo âm sắc Hộp nhạc ấm áp & Lo-fi Rhodes (không cần file .mp3 bên ngoài).
 * Hoạt động độc lập hoàn toàn với âm thanh hiệu ứng xoay khối Rubik (SFX).
 */

const BGM_STORAGE_KEY = 'gamehub_children_bgm_enabled_v1'

type BgmListener = (isPlaying: boolean) => void

interface MelodyStep {
  /** Tần số nốt giai điệu hộp nhạc (null = nghỉ) */
  melodyHz: number | null
  /** Hợp âm nền ấm (chỉ đánh ở phách đầu mỗi ô nhịp 4 phách) */
  chordHz?: number[]
}

// Vòng hòa thanh êm dịu Fmaj7 -> Em7 -> Dm7 -> Cmaj7 (16 bước, mỗi bước ~0.48s ~ 125 BPM eighth-feel nhẹ nhàng)
const LULLABY_LOOP: MelodyStep[] = [
  // Ô nhịp 1: Fmaj7 (F3 - A3 - C4 - E4)
  { chordHz: [174.61, 220.0, 261.63, 329.63], melodyHz: 523.25 }, // C5
  { melodyHz: 659.25 }, // E5
  { melodyHz: 698.46 }, // F5
  { melodyHz: 880.0 }, // A5

  // Ô nhịp 2: Em7 (E3 - G3 - B3 - D4)
  { chordHz: [164.81, 196.0, 246.94, 293.66], melodyHz: 783.99 }, // G5
  { melodyHz: 659.25 }, // E5
  { melodyHz: 587.33 }, // D5
  { melodyHz: null },

  // Ô nhịp 3: Dm7 (D3 - F3 - A3 - C4)
  { chordHz: [146.83, 174.61, 220.0, 261.63], melodyHz: 698.46 }, // F5
  { melodyHz: 587.33 }, // D5
  { melodyHz: 523.25 }, // C5
  { melodyHz: 440.0 }, // A4

  // Ô nhịp 4: Cmaj7 -> G6 dẫn nhẹ về đầu vòng (C3 - E3 - G3 - B3)
  { chordHz: [130.81, 164.81, 196.0, 246.94], melodyHz: 523.25 }, // C5
  { melodyHz: 587.33 }, // D5
  { melodyHz: 659.25 }, // E5
  { melodyHz: null },
]

const STEP_DURATION_SEC = 0.52
const LOOKAHEAD_MS = 200
const SCHEDULE_AHEAD_SEC = 0.55

class BackgroundMusicManager {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private timerId: number | null = null
  private playing = false
  private currentStep = 0
  private nextNoteTime = 0
  private listeners = new Set<BgmListener>()
  private unlockBound = false

  constructor() {
    if (typeof window !== 'undefined') {
      const saved = this.loadPreference()
      if (saved) {
        this.bindFirstGestureAutoResume()
      }
    }
  }

  private loadPreference(): boolean {
    try {
      return window.localStorage.getItem(BGM_STORAGE_KEY) === '1'
    } catch {
      return false
    }
  }

  private savePreference(val: boolean): void {
    try {
      window.localStorage.setItem(BGM_STORAGE_KEY, val ? '1' : '0')
    } catch {
      // Bỏ qua nếu trình duyệt khóa bộ nhớ
    }
  }

  private bindFirstGestureAutoResume(): void {
    if (this.unlockBound || typeof window === 'undefined') return
    this.unlockBound = true

    const resumeOnGesture = () => {
      window.removeEventListener('pointerdown', resumeOnGesture)
      window.removeEventListener('keydown', resumeOnGesture)
      this.unlockBound = false
      if (this.loadPreference() && !this.playing) {
        this.start()
      }
    }

    window.addEventListener('pointerdown', resumeOnGesture, { once: true })
    window.addEventListener('keydown', resumeOnGesture, { once: true })
  }

  public isPlaying(): boolean {
    return this.playing
  }

  public subscribe(listener: BgmListener): () => void {
    this.listeners.add(listener)
    listener(this.playing)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private emit(): void {
    for (const l of this.listeners) {
      l(this.playing)
    }
  }

  private ensureAudioGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null

      const ctx = new AudioCtx()
      const master = ctx.createGain()
      master.gain.setValueAtTime(0.0001, ctx.currentTime)

      // Bộ lọc thông thấp mềm mại tạo chất âm ấm áp không chói tai
      const warmthFilter = ctx.createBiquadFilter()
      warmthFilter.type = 'lowpass'
      warmthFilter.frequency.setValueAtTime(1900, ctx.currentTime)
      warmthFilter.Q.setValueAtTime(0.7, ctx.currentTime)

      master.connect(warmthFilter)
      warmthFilter.connect(ctx.destination)

      this.ctx = ctx
      this.masterGain = master
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }

    return this.ctx
  }

  private scheduleMusicBoxNote(ctx: AudioContext, dest: AudioNode, freq: number, time: number): void {
    // Nốt chính âm sắc chuông hộp nhạc ấm (Sine)
    const mainOsc = ctx.createOscillator()
    mainOsc.type = 'sine'
    mainOsc.frequency.setValueAtTime(freq, time)

    // Họa âm bậc 2 rất nhẹ tạo độ long lanh đặc trưng của hộp nhạc gỗ
    const bellOsc = ctx.createOscillator()
    bellOsc.type = 'triangle'
    bellOsc.frequency.setValueAtTime(freq * 2, time)

    const mainGain = ctx.createGain()
    mainGain.gain.setValueAtTime(0.0001, time)
    mainGain.gain.linearRampToValueAtTime(0.16, time + 0.018)
    mainGain.gain.exponentialRampToValueAtTime(0.0001, time + 1.35)

    const bellGain = ctx.createGain()
    bellGain.gain.setValueAtTime(0.0001, time)
    bellGain.gain.linearRampToValueAtTime(0.025, time + 0.01)
    bellGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.45)

    mainOsc.connect(mainGain)
    mainGain.connect(dest)

    bellOsc.connect(bellGain)
    bellGain.connect(dest)

    mainOsc.start(time)
    mainOsc.stop(time + 1.4)

    bellOsc.start(time)
    bellOsc.stop(time + 0.5)
  }

  private scheduleWarmPadChord(
    ctx: AudioContext,
    dest: AudioNode,
    freqs: number[],
    time: number,
    duration: number,
  ): void {
    for (const freq of freqs) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, time)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, time)
      gain.gain.linearRampToValueAtTime(0.045, time + 0.18)
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)

      osc.connect(gain)
      gain.connect(dest)

      osc.start(time)
      osc.stop(time + duration + 0.05)
    }
  }

  private schedulerTick = (): void => {
    if (!this.playing || !this.ctx || !this.masterGain) return

    while (this.nextNoteTime < this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      const step = LULLABY_LOOP[this.currentStep]
      if (step.chordHz) {
        this.scheduleWarmPadChord(
          this.ctx,
          this.masterGain,
          step.chordHz,
          this.nextNoteTime,
          STEP_DURATION_SEC * 3.9,
        )
      }
      if (step.melodyHz !== null) {
        this.scheduleMusicBoxNote(this.ctx, this.masterGain, step.melodyHz, this.nextNoteTime)
      }

      this.nextNoteTime += STEP_DURATION_SEC
      this.currentStep = (this.currentStep + 1) % LULLABY_LOOP.length
    }
  }

  public start(): void {
    const ctx = this.ensureAudioGraph()
    if (!ctx || !this.masterGain) return

    if (this.playing) return
    this.playing = true
    this.savePreference(true)

    const now = ctx.currentTime
    this.masterGain.gain.cancelScheduledValues(now)
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now)
    this.masterGain.gain.linearRampToValueAtTime(0.55, now + 0.45)

    this.currentStep = 0
    this.nextNoteTime = now + 0.08
    this.schedulerTick()

    if (this.timerId !== null) {
      window.clearInterval(this.timerId)
    }
    this.timerId = window.setInterval(this.schedulerTick, LOOKAHEAD_MS)
    this.emit()
  }

  public stop(): void {
    this.playing = false
    this.savePreference(false)

    if (this.timerId !== null) {
      window.clearInterval(this.timerId)
      this.timerId = null
    }

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime
      this.masterGain.gain.cancelScheduledValues(now)
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now)
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25)
    }

    this.emit()
  }

  public toggle(): boolean {
    if (this.playing) {
      this.stop()
    } else {
      this.start()
    }
    return this.playing
  }
}

export const bgmManager = new BackgroundMusicManager()
