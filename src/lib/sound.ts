/**
 * Bộ tổng hợp âm thanh cơ học Rubik & hiệu ứng chiến thắng bằng Web Audio API thuần túy (không dùng file .mp3 ngoài).
 * Mô phỏng tiếng nhựa từ tính (magnetic speedcube click) êm tai, có biến thiên cao độ tự nhiên.
 */

const SOUND_STORAGE_KEY = 'rubik3d_sound_enabled_v1'

class RubikSoundManager {
  private ctx: AudioContext | null = null
  private noiseBuffer: AudioBuffer | null = null
  private enabled: boolean
  private lastClickAt = 0

  constructor() {
    this.enabled = this.loadInitialPreference()
  }

  private loadInitialPreference(): boolean {
    if (typeof window === 'undefined') return true
    try {
      const saved = window.localStorage.getItem(SOUND_STORAGE_KEY)
      return saved === null ? true : saved === '1'
    } catch {
      return true
    }
  }

  public isEnabled(): boolean {
    return this.enabled
  }

  public setEnabled(next: boolean): void {
    this.enabled = next
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SOUND_STORAGE_KEY, next ? '1' : '0')
      } catch {
        // Bỏ qua nếu trình duyệt chặn localStorage
      }
    }
  }

  public toggle(): boolean {
    this.setEnabled(!this.enabled)
    if (this.enabled) {
      this.playTurnClick({ isFast: true })
    }
    return this.enabled
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null
      this.ctx = new AudioCtx()
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }

    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate
      const length = Math.floor(sampleRate * 0.05) // 50ms white noise buffer
      const buffer = this.ctx.createBuffer(1, length, sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < length; i++) {
        // Bao hình giảm dần tự nhiên ngay trong mẫu nhiễu
        const env = Math.pow(1 - i / length, 2)
        data[i] = (Math.random() * 2 - 1) * env
      }
      this.noiseBuffer = buffer
    }

    return this.ctx
  }

  private triggerSingleSnap(ctx: AudioContext, startTime: number, gainScale: number): void {
    const jitter = 0.94 + Math.random() * 0.12

    // 1. Tiếng "tách" ma sát nhựa êm qua bộ lọc thông dải (Bandpass)
    if (this.noiseBuffer) {
      const noiseSrc = ctx.createBufferSource()
      noiseSrc.buffer = this.noiseBuffer

      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(1320 * jitter, startTime)
      filter.Q.setValueAtTime(2.1, startTime)

      const noiseGain = ctx.createGain()
      noiseGain.gain.setValueAtTime(0.0001, startTime)
      noiseGain.gain.linearRampToValueAtTime(0.14 * gainScale, startTime + 0.003)
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.032)

      noiseSrc.connect(filter)
      filter.connect(noiseGain)
      noiseGain.connect(ctx.destination)

      noiseSrc.start(startTime)
      noiseSrc.stop(startTime + 0.04)
    }

    // 2. Tiếng nam châm hút trầm ấm (Magnetic Thud)
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(235 * jitter, startTime)
    osc.frequency.exponentialRampToValueAtTime(88 * jitter, startTime + 0.028)

    const oscGain = ctx.createGain()
    oscGain.gain.setValueAtTime(0.0001, startTime)
    oscGain.gain.linearRampToValueAtTime(0.11 * gainScale, startTime + 0.002)
    oscGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.03)

    osc.connect(oscGain)
    oscGain.connect(ctx.destination)

    osc.start(startTime)
    osc.stop(startTime + 0.035)
  }

  /** Phát tiếng "tách" cơ học khi xoay mặt Rubik */
  public playTurnClick(options?: { isDouble?: boolean; isFast?: boolean }): void {
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (nowPerf - this.lastClickAt < 28) return
    this.lastClickAt = nowPerf

    const ctx = this.ensureContext()
    if (!ctx) return

    const t0 = ctx.currentTime
    const scale = options?.isFast ? 0.72 : 1

    this.triggerSingleSnap(ctx, t0, scale)
    if (options?.isDouble) {
      this.triggerSingleSnap(ctx, t0 + 0.055, scale * 0.85)
    }
  }

  /** Phát tiếng bút máy / bút chì viết nét X hoặc O sột soạt tự nhiên trên giấy kẻ ô */
  public playPenWrite(mark: 'X' | 'O'): void {
    const ctx = this.ensureContext()
    if (!ctx || !this.noiseBuffer) return

    const t0 = ctx.currentTime

    const strokeScratch = (start: number, duration: number, freqStart: number, freqEnd: number) => {
      // Tạo nguồn nhiễu lặp nhẹ cho nét bút dài hơn 50ms
      const sampleRate = ctx.sampleRate
      const len = Math.max(1, Math.floor(sampleRate * duration))
      const buf = ctx.createBuffer(1, len, sampleRate)
      const ch = buf.getChannelData(0)
      for (let i = 0; i < len; i++) {
        const u = i / len
        const env = Math.sin(Math.PI * u) * (0.75 + 0.25 * Math.random())
        ch[i] = (Math.random() * 2 - 1) * env
      }

      const src = ctx.createBufferSource()
      src.buffer = buf

      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(freqStart, start)
      filter.frequency.linearRampToValueAtTime(freqEnd, start + duration)
      filter.Q.setValueAtTime(1.8, start)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(0.11, start + Math.min(0.02, duration * 0.25))
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

      src.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)

      src.start(start)
      src.stop(start + duration + 0.01)
    }

    if (mark === 'X') {
      // Hai nét gạch chéo dứt khoát của chữ X
      strokeScratch(t0, 0.12, 2600, 3300)
      strokeScratch(t0 + 0.14, 0.13, 2900, 2400)
    } else {
      // Một nét vòng tròn mềm mại liên tục của chữ O
      strokeScratch(t0, 0.25, 2300, 3100)
    }
  }

  /** Phát tiếng nhịp đập "1... 2... 3..." ấm áp khi 2 bàn tay nhún Oẳn tù tì */
  public playRpsBeat(beatIndex: 1 | 2 | 3): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const t0 = ctx.currentTime
    const pitchMap: Record<1 | 2 | 3, number> = {
      1: 290,
      2: 330,
      3: 392,
    }
    const baseFreq = pitchMap[beatIndex]

    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(baseFreq, t0)
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.52, t0 + 0.09)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.linearRampToValueAtTime(0.14, t0 + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(t0)
    osc.stop(t0 + 0.11)
  }

  /** Phát âm thanh khi 2 bàn tay đồng loạt mở ra kết quả Oẳn tù tì */
  public playRpsReveal(outcome: 'win' | 'lose' | 'draw'): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const t0 = ctx.currentTime
    const freqs =
      outcome === 'win'
        ? [523.25, 659.25, 783.99] // C5 - E5 - G5 tươi sáng
        : outcome === 'draw'
          ? [440, 392] // A4 - G4 vui nhộn báo hòa
          : [493.88, 392] // B4 - G4 dịu nhẹ

    freqs.forEach((f, idx) => {
      const start = t0 + idx * 0.065
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, start)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(0.12, start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(start)
      osc.stop(start + 0.24)
    })
  }

  /** Phát âm báo trầm nhẹ khi điền sai số Sudoku */
  public playMistakeAlert(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const t0 = ctx.currentTime
    const freqs = [240, 185]
    freqs.forEach((f, idx) => {
      const start = t0 + idx * 0.08
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(f, start)

      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(620, start)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(0.09, start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14)

      osc.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)

      osc.start(start)
      osc.stop(start + 0.15)
    })
  }

  /** Phát tiếng thông báo chuông đôi dịu nhẹ khi có lời mời thách đấu game mới */
  public playInviteNotification(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const t0 = ctx.currentTime
    const notes = [587.33, 880] // D5 -> A5 trong trẻo
    notes.forEach((freq, idx) => {
      const start = t0 + idx * 0.11
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, start)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(0.12, start + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(start)
      osc.stop(start + 0.32)
    })
  }

  /** Phát tiếng "pop" êm nhẹ khi nhận tin nhắn Chat mới */
  public playChatPing(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const t0 = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(480, t0)
    osc.frequency.exponentialRampToValueAtTime(760, t0 + 0.065)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.linearRampToValueAtTime(0.095, t0 + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11)

    osc.connect(gain)
    osc.connect(ctx.destination)

    osc.start(t0)
    osc.stop(t0 + 0.12)
  }

  /** Phát âm thanh khởi động trong trẻo, nhẹ nhàng khi nhấn "Bắt đầu" hoặc "Tiếp tục" ván đấu */
  public playGameStart(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const t0 = ctx.currentTime
    const notes = [392, 587.33] // G4 -> D5 ấm áp, sẵn sàng
    notes.forEach((freq, idx) => {
      const start = t0 + idx * 0.075
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, start)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(0.12, start + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(start)
      osc.stop(start + 0.24)
    })
  }

  /** Phát giai điệu êm tai khi hoàn thành khối Rubik hoặc thắng 1 ván đấu */
  public playSolvedChime(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const notes = [523.25, 659.25, 783.99, 1046.5] // C5 - E5 - G5 - C6
    const baseTime = ctx.currentTime

    notes.forEach((freq, idx) => {
      const start = baseTime + idx * 0.075
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, start)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(0.12, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(start)
      osc.stop(start + 0.36)
    })
  }

  /** Phát kèn chúc mừng rực rỡ khi phá Kỷ lục cá nhân (PB), Kỷ lục Server (SR) hoặc Lên cấp (Level Up) */
  public playCelebrationFanfare(): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51] // C5 E5 G5 B5 C6 E6
    const baseTime = ctx.currentTime

    notes.forEach((freq, idx) => {
      const start = baseTime + idx * 0.068
      const duration = idx === notes.length - 1 ? 0.55 : 0.28

      const osc = ctx.createOscillator()
      osc.type = idx === notes.length - 1 ? 'sine' : 'triangle'
      osc.frequency.setValueAtTime(freq, start)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(0.14, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(start)
      osc.stop(start + duration + 0.02)
    })
  }
}

export const soundManager = new RubikSoundManager()
