import { Bot, Clock, Crown, Hand, Loader2, RefreshCw } from 'lucide-react'
import { RPS_LABELS } from '../../../lib/caro'
import type { RpsChoice } from '../../../lib/caro'

const RPS_ORDER: RpsChoice[] = ['scissors', 'rock', 'paper']

export type RpsVisualPhase = 'choosing' | 'waiting_opponent' | 'pumping' | 'revealed'

interface CaroRpsOverlayProps {
  modeLabel: string
  myName: string
  opponentName: string
  isOpponentAi: boolean
  phase: RpsVisualPhase
  pumpBeat: 0 | 1 | 2 | 3
  selectedChoice: RpsChoice | null
  revealedMyChoice: RpsChoice | null
  revealedOpponentChoice: RpsChoice | null
  revealOutcome: 'win' | 'lose' | 'draw' | null
  statusMessage: string | null
  turnCountdownSec?: number | null
  onPick: (choice: RpsChoice) => void
}

/**
 * Đồ họa SVG Cánh tay + Bàn tay Oẳn tù tì (hướng từ trái sang phải trong hệ tọa độ cục bộ):
 * - Gốc (0, 0) đặt tại cổ tay để dễ lật đối xứng ngang cho bên phải và tạo nhịp nhún 1-2-3 tự nhiên.
 * - Hỗ trợ đủ 3 tư thế bàn tay rõ nét: Búa (rock), Kéo (scissors), Bao (paper).
 */
function RpsArmSvg({
  pose,
  sleeveTheme,
  isRobot,
  isWinner,
}: {
  pose: RpsChoice
  sleeveTheme: 'amber' | 'teal'
  isRobot?: boolean
  isWinner?: boolean
}) {
  const sleeveMain = sleeveTheme === 'amber' ? '#D97706' : '#0D9488'
  const sleeveDark = sleeveTheme === 'amber' ? '#92400E' : '#115E59'
  const sleeveLight = sleeveTheme === 'amber' ? '#F59E0B' : '#14B8A6'
  const skinBase = '#FAD4B8'
  const skinShade = '#F1BC97'
  const skinStroke = isWinner ? '#D97706' : '#A66E4E'

  return (
    <g>
      {/* Vầng sáng vàng kim bao quanh bàn tay thắng cuộc */}
      {isWinner && (
        <ellipse
          cx="62"
          cy="0"
          rx="68"
          ry="54"
          fill="#FEF3C7"
          stroke="#F59E0B"
          strokeWidth="2.5"
          strokeDasharray="6 4"
          opacity="0.88"
        />
      )}

      {/* Bóng đổ nhẹ phía dưới cánh tay */}
      <ellipse cx="30" cy="44" rx="76" ry="10" fill="#44403C" opacity="0.1" />

      {/* Cánh tay áo vươn từ mép ngoài vào cổ tay (x: -145 -> -8) */}
      <path
        d="M -150 -28 L -14 -21 C -8 -21 -5 -16 -5 -10 L -5 12 C -5 18 -8 23 -14 23 L -150 30 Z"
        fill={sleeveMain}
        stroke={sleeveDark}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Nếp sáng mặt trên tay áo */}
      <path
        d="M -146 -22 L -18 -16"
        stroke={sleeveLight}
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.55"
      />

      {/* Họa tiết viền công nghệ / mạch Robot nếu đối thủ là Máy AI */}
      {isRobot && (
        <g>
          <path
            d="M -135 4 L -78 4 L -64 -7 L -26 -7"
            fill="none"
            stroke="#99F6E4"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="-78" cy="4" r="3" fill="#5EEAD4" />
          <circle cx="-26" cy="-7" r="3.2" fill="#FEF08A" />
          <rect
            x="-44"
            y="-22"
            width="10"
            height="44"
            rx="3"
            fill="#CBD5E1"
            stroke="#475569"
            strokeWidth="1.4"
          />
          <circle cx="-39" cy="-8" r="2.3" fill="#2DD4BF" />
          <circle cx="-39" cy="8" r="2.3" fill="#F59E0B" />
        </g>
      )}

      {/* Cổ tay áo sơ mi trắng ngà */}
      <rect
        x="-16"
        y="-23"
        width="16"
        height="46"
        rx="5"
        fill={isRobot ? '#E2E8F0' : '#FFFDF9'}
        stroke={isRobot ? '#64748B' : '#D6C9B4'}
        strokeWidth="1.8"
      />
      <circle
        cx="-8"
        cy="12"
        r="3.2"
        fill={sleeveLight}
        stroke={sleeveDark}
        strokeWidth="1.2"
      />

      {/* ==================== TƯ THẾ 1: BÚA ✊ (NẮM ĐẤM) ==================== */}
      {pose === 'rock' && (
        <g>
          {/* Khối mu & lòng nắm đấm */}
          <path
            d="M 0 -20 C 18 -26, 48 -26, 62 -16 C 72 -8, 72 14, 60 22 C 46 30, 16 27, 0 20 Z"
            fill={skinBase}
            stroke={skinStroke}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* 4 đốt ngón tay cuộn tròn xếp chồng */}
          <rect
            x="40"
            y="-22"
            width="28"
            height="11"
            rx="5.5"
            fill={skinShade}
            stroke={skinStroke}
            strokeWidth="1.7"
          />
          <rect
            x="43"
            y="-11"
            width="28"
            height="11"
            rx="5.5"
            fill={skinBase}
            stroke={skinStroke}
            strokeWidth="1.7"
          />
          <rect
            x="42"
            y="0"
            width="27"
            height="11"
            rx="5.5"
            fill={skinShade}
            stroke={skinStroke}
            strokeWidth="1.7"
          />
          <rect
            x="38"
            y="11"
            width="24"
            height="10.5"
            rx="5.2"
            fill={skinBase}
            stroke={skinStroke}
            strokeWidth="1.7"
          />
          {/* Ngón cái khóa ngang phía trên nắm đấm */}
          <path
            d="M 14 -16 C 26 -28, 50 -27, 56 -15 C 59 -9, 52 -3, 42 -5 C 31 -7, 22 -8, 14 -16 Z"
            fill="#FCE0C8"
            stroke={skinStroke}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* ==================== TƯ THẾ 2: KÉO ✌️ (2 NGÓN CHỮ V) ==================== */}
      {pose === 'scissors' && (
        <g>
          {/* Lòng bàn tay */}
          <path
            d="M 0 -19 C 18 -24, 46 -22, 56 -12 C 63 -2, 62 15, 50 22 C 36 28, 14 25, 0 19 Z"
            fill={skinBase}
            stroke={skinStroke}
            strokeWidth="2"
          />
          {/* Ngón trỏ duỗi vươn chéo lên tạo nhánh trên chữ V */}
          <g transform="translate(46, -12) rotate(-15)">
            <rect
              x="0"
              y="-7"
              width="58"
              height="14"
              rx="7"
              fill="#FCE0C8"
              stroke={skinStroke}
              strokeWidth="2"
            />
            <ellipse cx="51" cy="0" rx="4" ry="3.2" fill="#FFF7ED" opacity="0.85" />
          </g>
          {/* Ngón giữa duỗi vươn chéo xuống tạo nhánh dưới chữ V */}
          <g transform="translate(48, 2) rotate(13)">
            <rect
              x="0"
              y="-7"
              width="60"
              height="14"
              rx="7"
              fill={skinBase}
              stroke={skinStroke}
              strokeWidth="2"
            />
            <ellipse cx="53" cy="0" rx="4" ry="3.2" fill="#FFF7ED" opacity="0.85" />
          </g>
          {/* Ngón áp út & ngón út gập gọn vào lòng bàn tay */}
          <rect
            x="38"
            y="7"
            width="24"
            height="10"
            rx="5"
            fill={skinShade}
            stroke={skinStroke}
            strokeWidth="1.7"
          />
          <rect
            x="34"
            y="16"
            width="21"
            height="9.5"
            rx="4.8"
            fill={skinShade}
            stroke={skinStroke}
            strokeWidth="1.7"
          />
          {/* Ngón cái giữ nhẹ lên ngón áp út */}
          <path
            d="M 14 -10 C 26 -16, 44 -10, 48 1 C 50 7, 42 12, 33 9 C 24 6, 17 0, 14 -10 Z"
            fill="#FCE0C8"
            stroke={skinStroke}
            strokeWidth="1.9"
          />
        </g>
      )}

      {/* ==================== TƯ THẾ 3: BAO 🖐️ (XÒE 5 NGÓN) ==================== */}
      {pose === 'paper' && (
        <g>
          {/* Ngón cái xòe hướng lên trên */}
          <g transform="translate(22, -16) rotate(-42)">
            <rect
              x="0"
              y="-6.5"
              width="42"
              height="13"
              rx="6.5"
              fill="#FCE0C8"
              stroke={skinStroke}
              strokeWidth="1.9"
            />
          </g>
          {/* 4 ngón tay xòe quạt tự nhiên về phía trước */}
          <g transform="translate(48, -15) rotate(-14)">
            <rect
              x="0"
              y="-6"
              width="52"
              height="12"
              rx="6"
              fill="#FCE0C8"
              stroke={skinStroke}
              strokeWidth="1.9"
            />
          </g>
          <g transform="translate(52, -4) rotate(-4)">
            <rect
              x="0"
              y="-6.2"
              width="58"
              height="12.4"
              rx="6.2"
              fill={skinBase}
              stroke={skinStroke}
              strokeWidth="1.9"
            />
          </g>
          <g transform="translate(51, 7) rotate(6)">
            <rect
              x="0"
              y="-6"
              width="54"
              height="12"
              rx="6"
              fill="#FCE0C8"
              stroke={skinStroke}
              strokeWidth="1.9"
            />
          </g>
          <g transform="translate(46, 17) rotate(17)">
            <rect
              x="0"
              y="-5.5"
              width="44"
              height="11"
              rx="5.5"
              fill={skinShade}
              stroke={skinStroke}
              strokeWidth="1.9"
            />
          </g>
          {/* Lòng bàn tay mở rộng */}
          <path
            d="M 0 -18 C 20 -23, 50 -22, 56 -14 C 62 -4, 60 16, 50 22 C 36 27, 15 24, 0 18 Z"
            fill={skinBase}
            stroke={skinStroke}
            strokeWidth="2"
          />
        </g>
      )}
    </g>
  )
}

export function CaroRpsOverlay({
  modeLabel,
  myName,
  opponentName,
  isOpponentAi,
  phase,
  pumpBeat,
  selectedChoice,
  revealedMyChoice,
  revealedOpponentChoice,
  revealOutcome,
  statusMessage,
  turnCountdownSec,
  onPick,
}: CaroRpsOverlayProps) {
  const buttonsLocked =
    phase === 'waiting_opponent' ||
    phase === 'pumping' ||
    (phase === 'revealed' && revealOutcome !== 'draw')

  // Trước khi mở tay (choosing / waiting / pumping), cả 2 bàn tay luôn nắm đấm (rock)
  const leftPose: RpsChoice =
    phase === 'revealed' && revealedMyChoice ? revealedMyChoice : 'rock'
  const rightPose: RpsChoice =
    phase === 'revealed' && revealedOpponentChoice ? revealedOpponentChoice : 'rock'

  const leftWon = phase === 'revealed' && revealOutcome === 'win'
  const rightWon = phase === 'revealed' && revealOutcome === 'lose'
  const isDrawReveal = phase === 'revealed' && revealOutcome === 'draw'

  const leftAnimClass =
    phase === 'pumping'
      ? 'caro-rps-pump-3'
      : phase === 'revealed'
        ? isDrawReveal
          ? 'caro-rps-tie-shake'
          : 'caro-rps-reveal-pop'
        : 'caro-hand-idle-bob'

  const rightAnimClass =
    phase === 'pumping'
      ? 'caro-rps-pump-3'
      : phase === 'revealed'
        ? isDrawReveal
          ? 'caro-rps-tie-shake'
          : 'caro-rps-reveal-pop'
        : 'caro-hand-idle-bob'

  return (
    <div className="flex w-full flex-col items-center gap-4 rounded-3xl border-2 border-amber-300/90 bg-gradient-to-br from-[#FFFDF9] via-[#FAF4E8] to-[#EEF7F4] p-4 text-center shadow-md sm:p-6">
      {/* Tiêu đề sân khấu Oẳn tù tì */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-800">
          <Hand className="h-3.5 w-3.5 text-amber-600" />
          <span>Sân Khấu Oẳn Tù Tì • Tranh Quyền Đi Trước (X)</span>
        </span>
        {turnCountdownSec !== undefined && turnCountdownSec !== null && (
          <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-3 py-1 font-mono text-xs font-black text-rose-700">
            <Clock className="h-3.5 w-3.5 text-rose-600" />
            <span>{turnCountdownSec}s</span>
          </span>
        )}
      </div>

      <p className="max-w-lg text-xs leading-relaxed text-stone-600 sm:text-sm">
        {modeLabel}: Ai thắng Oẳn tù tì sẽ cầm <strong className="text-amber-700">Tay Cam • Bút X</strong> đánh nước đầu tiên ở <strong>Ván 1/3</strong>!
      </p>

      {/* ==================== SÂN KHẤU ĐỐI ĐẦU 2 BÀN TAY SVG ==================== */}
      <div className="relative w-full max-w-[640px] overflow-hidden rounded-2xl border border-[#DFD5C5] bg-[#FFFDF9] shadow-inner">
        {/* Nhãn tên 2 bên góc trên sân khấu */}
        <div className="flex items-center justify-between border-b border-[#EFE8DC] bg-[#FAF6EE] px-3.5 py-2 text-xs">
          <div className="flex items-center gap-1.5 font-extrabold text-amber-800">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
            <span className="max-w-[130px] truncate sm:max-w-[190px]">{myName}</span>
            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-900">
              Tay Cam
            </span>
          </div>

          <span className="font-mono text-[11px] font-black tracking-widest text-stone-400">
            VS
          </span>

          <div className="flex items-center gap-1.5 font-extrabold text-teal-800">
            <span className="rounded-md bg-teal-100 px-1.5 py-0.5 text-[10px] text-teal-900">
              {isOpponentAi ? 'Tay Robot' : 'Tay Ngọc'}
            </span>
            <span className="max-w-[130px] truncate sm:max-w-[190px]">{opponentName}</span>
            {isOpponentAi ? (
              <Bot className="h-3.5 w-3.5 text-teal-600" />
            ) : (
              <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
            )}
          </div>
        </div>

        {/* Sân khấu SVG 2 cánh tay hướng vào nhau */}
        <div className="relative">
          <svg
            viewBox="0 0 660 205"
            className="h-[155px] w-full select-none sm:h-[195px]"
          >
            {/* Họa tiết vòng tròn tâm đấu trường nhẹ ở giữa */}
            <circle
              cx="330"
              cy="108"
              r="58"
              fill="#FAF6EE"
              stroke="#E6DFD3"
              strokeWidth="1.5"
              strokeDasharray="5 5"
            />

            {/* CÁNH TAY BÊN TRÁI (BẠN — CỔ TAY ÁO CAM HỔ PHÁCH amber-600) */}
            <g
              transform={`translate(148, ${rightWon ? 116 : 108})`}
              opacity={rightWon ? 0.5 : 1}
              style={{ transition: 'opacity 240ms ease, transform 240ms ease' }}
            >
              <g className={leftAnimClass}>
                <RpsArmSvg
                  pose={leftPose}
                  sleeveTheme="amber"
                  isWinner={leftWon}
                />
              </g>
            </g>

            {/* CÁNH TAY BÊN PHẢI (ĐỐI THỦ / MÁY AI — CỔ TAY ÁO XANH NGỌC teal-600, LẬT ĐỐI XỨNG NGANG) */}
            <g
              transform={`translate(512, ${leftWon ? 116 : 108}) scale(-1, 1)`}
              opacity={leftWon ? 0.5 : 1}
              style={{ transition: 'opacity 240ms ease, transform 240ms ease' }}
            >
              <g className={rightAnimClass}>
                <RpsArmSvg
                  pose={rightPose}
                  sleeveTheme="teal"
                  isRobot={isOpponentAi}
                  isWinner={rightWon}
                />
              </g>
            </g>

            {/* Nhãn nổi "Đi trước (X)" phát sáng phía trên bàn tay thắng */}
            {leftWon && (
              <g transform="translate(195, 30)">
                <rect
                  x="-64"
                  y="-15"
                  width="128"
                  height="28"
                  rx="14"
                  fill="#D97706"
                  stroke="#FDE68A"
                  strokeWidth="2"
                />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  className="fill-white font-sans text-[12px] font-black"
                >
                  ★ Đi trước (X)
                </text>
              </g>
            )}

            {rightWon && (
              <g transform="translate(465, 30)">
                <rect
                  x="-64"
                  y="-15"
                  width="128"
                  height="28"
                  rx="14"
                  fill="#D97706"
                  stroke="#FDE68A"
                  strokeWidth="2"
                />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  className="fill-white font-sans text-[12px] font-black"
                >
                  ★ Đi trước (X)
                </text>
              </g>
            )}

            {/* Nhãn tên thế tay vừa mở ra ở góc dưới mỗi tay */}
            {phase === 'revealed' && revealedMyChoice && (
              <text
                x="192"
                y="186"
                textAnchor="middle"
                className="fill-stone-700 font-sans text-[13px] font-extrabold"
              >
                {RPS_LABELS[revealedMyChoice].emoji} {RPS_LABELS[revealedMyChoice].title}
              </text>
            )}

            {phase === 'revealed' && revealedOpponentChoice && (
              <text
                x="468"
                y="186"
                textAnchor="middle"
                className="fill-stone-700 font-sans text-[13px] font-extrabold"
              >
                {RPS_LABELS[revealedOpponentChoice].emoji} {RPS_LABELS[revealedOpponentChoice].title}
              </text>
            )}
          </svg>

          {/* Huy hiệu trung tâm: Đếm nhịp "1... 2... 3..." hoặc "Hòa! Chọn lại nhé" */}
          {phase === 'pumping' && pumpBeat > 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                key={`beat-${pumpBeat}`}
                className="caro-rps-reveal-pop flex h-14 w-24 items-center justify-center rounded-2xl border-2 border-amber-500 bg-[#FFFDF9]/95 font-mono text-2xl font-black text-amber-600 shadow-lg"
              >
                {pumpBeat}...
              </div>
            </div>
          )}

          {isDrawReveal && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="caro-rps-reveal-pop flex items-center gap-1.5 rounded-full border-2 border-amber-500 bg-amber-50/95 px-4 py-1.5 text-xs font-black text-amber-900 shadow-md sm:text-sm">
                <RefreshCw className="h-4 w-4 text-amber-600" />
                <span>Hòa! Chọn lại nhé</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dòng thông báo trạng thái chi tiết */}
      {statusMessage && (
        <div
          className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-2 text-xs font-extrabold sm:text-sm ${
            isDrawReveal
              ? 'border-amber-400 bg-amber-50 text-amber-900'
              : leftWon
                ? 'border-amber-400 bg-amber-50 text-amber-900'
                : 'border-teal-400 bg-teal-50 text-teal-900'
          }`}
        >
          {phase === 'waiting_opponent' ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-teal-600" />
          ) : leftWon || rightWon ? (
            <Crown className="h-4 w-4 shrink-0 text-amber-600" />
          ) : null}
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Bộ 3 thẻ chọn thế tay Kéo ✌️ - Búa ✊ - Bao 🖐️ */}
      <div className="grid w-full max-w-md grid-cols-3 gap-2.5 sm:gap-3.5">
        {RPS_ORDER.map((choice) => {
          const item = RPS_LABELS[choice]
          const isSelected = selectedChoice === choice

          return (
            <button
              key={choice}
              type="button"
              disabled={buttonsLocked}
              onClick={() => onPick(choice)}
              className={`group flex flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-3 transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-55 ${
                isSelected
                  ? 'border-amber-500 bg-amber-50 shadow-sm ring-2 ring-amber-400/40'
                  : 'border-[#DFD5C5] bg-[#FFFDF9] hover:-translate-y-0.5 hover:border-amber-500/70 hover:bg-[#FAF6EE] hover:shadow-sm'
              }`}
            >
              <span className="text-2xl transition duration-200 group-hover:scale-110 sm:text-3xl">
                {item.emoji}
              </span>
              <span className="text-xs font-black text-stone-800 sm:text-sm">{item.title}</span>
              <span className="text-[10px] font-semibold text-stone-500">{item.hint}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
