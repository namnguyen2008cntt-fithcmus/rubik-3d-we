import confetti from 'canvas-confetti'

const RUBIK_CONFETTI_COLORS = [
  '#F8FAFC', // White
  '#FACC15', // Yellow
  '#10B981', // Green
  '#2563EB', // Blue
  '#EF4444', // Red
  '#F97316', // Orange
]

export type CelebrationIntensity = 'standard' | 'grand'

/**
 * Kích hoạt hiệu ứng bắn pháo hoa rực rỡ mang 6 sắc màu đặc trưng của Rubik:
 * - 'standard': Khi phá Kỷ lục Cá nhân (PB) hoặc Lên cấp (Level Up).
 * - 'grand': Khi phá Kỷ lục Server (SR) — bắn pháo hoa liên hoàn hai bên màn hình.
 */
export function fireCelebrationConfetti(intensity: CelebrationIntensity = 'standard'): void {
  if (typeof window === 'undefined') return

  // Đợt pháo nổ trung tâm đầu tiên
  void confetti({
    particleCount: intensity === 'grand' ? 110 : 80,
    spread: 78,
    origin: { y: 0.62 },
    colors: RUBIK_CONFETTI_COLORS,
    zIndex: 9999,
  })

  // Hai pháo phụ bắn chéo từ góc trái và góc phải
  const durationMs = intensity === 'grand' ? 2400 : 1300
  const endAt = Date.now() + durationMs

  const launchSideCannons = () => {
    void confetti({
      particleCount: intensity === 'grand' ? 6 : 4,
      angle: 60,
      spread: 52,
      origin: { x: 0, y: 0.72 },
      colors: RUBIK_CONFETTI_COLORS,
      zIndex: 9999,
    })
    void confetti({
      particleCount: intensity === 'grand' ? 6 : 4,
      angle: 120,
      spread: 52,
      origin: { x: 1, y: 0.72 },
      colors: RUBIK_CONFETTI_COLORS,
      zIndex: 9999,
    })

    if (Date.now() < endAt) {
      window.requestAnimationFrame(launchSideCannons)
    }
  }

  window.setTimeout(launchSideCannons, 160)
}
