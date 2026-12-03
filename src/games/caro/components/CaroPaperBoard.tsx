import { useState } from 'react'
import { CARO_BOARD_SIZE } from '../../../lib/caro'
import type { CaroBoard, CaroCoord, CaroMark, CaroPlacedMove, CaroWinningLine } from '../../../lib/caro'

const CELL_UNIT = 40
const GRID_SPAN = CARO_BOARD_SIZE * CELL_UNIT // 600
const MARGIN_LEFT = 32
const MARGIN_TOP = 32
const MARGIN_RIGHT = 26
const MARGIN_BOTTOM = 26
const VIEW_W = MARGIN_LEFT + GRID_SPAN + MARGIN_RIGHT // 658
const VIEW_H = MARGIN_TOP + GRID_SPAN + MARGIN_BOTTOM // 658

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O']
const STAR_POINTS: ReadonlyArray<[number, number]> = [
  [3, 3],
  [3, 11],
  [7, 7],
  [11, 3],
  [11, 11],
]

export interface ActivePenAnimation extends CaroPlacedMove {
  animKey: number
}

interface CaroPaperBoardProps {
  board: CaroBoard
  lastMove: CaroCoord | null
  winningLine: CaroWinningLine | null
  activePenAnim: ActivePenAnimation | null
  currentTurnMark: CaroMark
  myMark: CaroMark
  isOpponentAi: boolean
  canInteract: boolean
  onSelectCell: (row: number, col: number) => void
}

/**
 * CÁNH TAY QUÂN X (Người đi trước):
 * - Xuất phát từ GÓC DƯỚI BÊN TRÁI bàn cờ, hướng chéo từ trái dưới lên ngòi bút tại gốc (0, 0).
 * - Tay áo màu Cam Hổ Phách (`amber-600` / `#D97706`), cầm bút ngòi cam vẽ 2 nét chữ X.
 */
function HandXBottomLeftSvg({
  isWriting,
  isRobot,
}: {
  isWriting: boolean
  isRobot?: boolean
}) {
  return (
    <g className={isWriting ? 'caro-nib-trace-x' : 'caro-hand-idle-bob'}>
      {/* Bóng đổ mềm trên mặt giấy */}
      <g
        opacity={isWriting ? 0.19 : 0.12}
        transform={isWriting ? 'translate(5, 8)' : 'translate(10, 15)'}
      >
        <path d="M -2 2 L -24 10 L -118 98 L -102 114 L -10 24 Z" fill="#44403C" />
        <ellipse
          cx="-74"
          cy="44"
          rx="42"
          ry="24"
          transform="rotate(-34 -74 44)"
          fill="#44403C"
        />
      </g>

      {/* Cây bút máy ngòi Cam Hổ Phách nghiêng từ trái-dưới lên đúng tâm (0, 0) */}
      <g>
        <circle cx="0" cy="0" r="2.3" fill="#D97706" />
        {/* Ngòi bút cam ánh đồng */}
        <path
          d="M 0 0 L -9 18 L -19 9 Z"
          fill="#F59E0B"
          stroke="#9A3412"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <line x1="-0.8" y1="0.8" x2="-10" y2="10" stroke="#7C2D12" strokeWidth="1" />

        {/* Cổ cầm bút */}
        <path
          d="M -9 18 L -25 34 L -36 23 L -19 9 Z"
          fill="#44403C"
          stroke="#292524"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Vòng nhẫn cam hổ phách */}
        <path
          d="M -24 33 L -28 37 L -39 26 L -35 22 Z"
          fill="#FB923C"
          stroke="#9A3412"
          strokeWidth="1"
        />

        {/* Thân bút cam nâu ấm áp */}
        <path
          d="M -28 37 L -120 129 C -124 133 -131 132 -135 128 C -139 124 -138 118 -133 114 L -39 26 Z"
          fill="#B45309"
          stroke="#78350F"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <line
          x1="-34"
          y1="37"
          x2="-122"
          y2="125"
          stroke="#FDE68A"
          strokeWidth="2.1"
          strokeLinecap="round"
          opacity="0.5"
        />
        <circle cx="-129" cy="122" r="5.8" fill="#F59E0B" stroke="#78350F" strokeWidth="1.3" />
      </g>

      {/* Bàn tay trái/phải vươn từ góc dưới bên trái + Tay áo Cam Hổ Phách (`amber-600`) */}
      <g>
        {/* Ngón giữa đỡ dưới cổ bút */}
        <path
          d="M -22 11 C -28 3, -43 4, -52 12 C -60 19, -64 26, -56 32 C -47 37, -30 20, -22 11 Z"
          fill="#F3C6A5"
          stroke="#A66E4E"
          strokeWidth="1.3"
        />

        {/* Mu & lòng bàn tay */}
        <path
          d="M -38 48 C -52 66, -82 72, -106 58 L -138 36 L -108 -2 C -82 2, -56 8, -42 22 Z"
          fill="#FAD4B8"
          stroke="#A66E4E"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />

        {/* Ngón trỏ đặt trên sống bút */}
        <path
          d="M -48 52 C -36 45, -22 34, -17 26 C -14 21, -18 16, -24 18 C -33 21, -49 31, -62 39"
          fill="#FCE0C8"
          stroke="#A66E4E"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <ellipse
          cx="-20.5"
          cy="22.5"
          rx="3.1"
          ry="2.1"
          transform="rotate(-36 -20.5 22.5)"
          fill="#FFF7ED"
          stroke="#C28B6B"
          strokeWidth="0.8"
        />

        {/* Ngón cái giữ thân bút */}
        <path
          d="M -55 28 C -42 26, -29 22, -24 16 C -20 11, -24 5, -32 7 C -44 9, -59 14, -70 20"
          fill="#FAD4B8"
          stroke="#A66E4E"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Cổ tay áo trắng ngà & Tay áo Cam Hổ Phách (`amber-600`) vươn từ góc dưới trái */}
        <path
          d="M -104 62 L -142 32 L -152 42 L -114 72 Z"
          fill={isRobot ? '#E2E8F0' : '#FFFDF9'}
          stroke={isRobot ? '#64748B' : '#D6C9B4'}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M -114 72 L -152 42 L -214 90 L -172 126 Z"
          fill="#D97706"
          stroke="#92400E"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="-131" cy="49" r="2.7" fill="#FBBF24" stroke="#92400E" strokeWidth="1" />

        {isRobot && (
          <path
            d="M -146 66 L -184 96"
            stroke="#FDE68A"
            strokeWidth="2"
            strokeDasharray="4 3"
            strokeLinecap="round"
          />
        )}
      </g>
    </g>
  )
}

/**
 * CÁNH TAY QUÂN O (Người đi sau / Máy AI):
 * - Xuất phát từ GÓC TRÊN BÊN PHẢI bàn cờ, nghiêng góc đối diện từ phải-trên xuống ngòi bút tại (0, 0).
 * - Tay áo màu Xanh Ngọc (`teal-600` / `#0D9488`) kèm viền công nghệ Robot nếu là Máy AI, cầm bút ngòi xanh ngọc khoanh tròn chữ O.
 */
function HandOTopRightSvg({
  isWriting,
  isRobot,
}: {
  isWriting: boolean
  isRobot?: boolean
}) {
  return (
    <g className={isWriting ? 'caro-nib-trace-o' : 'caro-hand-idle-bob'}>
      {/* Bóng đổ mềm trên mặt giấy */}
      <g
        opacity={isWriting ? 0.19 : 0.12}
        transform={isWriting ? 'translate(5, 8)' : 'translate(10, 15)'}
      >
        <path d="M 2 2 L 26 -8 L 122 -96 L 106 -112 L 10 -22 Z" fill="#44403C" />
        <ellipse
          cx="76"
          cy="-42"
          rx="42"
          ry="24"
          transform="rotate(-34 76 -42)"
          fill="#44403C"
        />
      </g>

      {/* Cây bút máy ngòi Xanh Ngọc nghiêng từ phải-trên xuống đúng tâm (0, 0) */}
      <g>
        <circle cx="0" cy="0" r="2.3" fill="#0D9488" />
        {/* Ngòi bút xanh ngọc */}
        <path
          d="M 0 0 L 9 -18 L 19 -9 Z"
          fill="#2DD4BF"
          stroke="#115E59"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <line x1="0.8" y1="-0.8" x2="10" y2="-10" stroke="#134E4A" strokeWidth="1" />

        {/* Cổ cầm bút */}
        <path
          d="M 9 -18 L 25 -34 L 36 -23 L 19 -9 Z"
          fill="#334155"
          stroke="#1E293B"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Vòng nhẫn xanh ngọc */}
        <path
          d="M 24 -33 L 28 -37 L 39 -26 L 35 -22 Z"
          fill="#14B8A6"
          stroke="#115E59"
          strokeWidth="1"
        />

        {/* Thân bút xanh ngọc trầm */}
        <path
          d="M 28 -37 L 120 -129 C 124 -133 131 -132 135 -128 C 139 -124 138 -118 133 -114 L 39 -26 Z"
          fill="#0F766E"
          stroke="#134E4A"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <line
          x1="34"
          y1="-37"
          x2="122"
          y2="-125"
          stroke="#99F6E4"
          strokeWidth="2.1"
          strokeLinecap="round"
          opacity="0.55"
        />
        <circle cx="129" cy="-122" r="5.8" fill="#2DD4BF" stroke="#134E4A" strokeWidth="1.3" />
      </g>

      {/* Bàn tay vươn từ góc trên bên phải + Tay áo Xanh Ngọc (`teal-600`) */}
      <g>
        {/* Ngón giữa đỡ dưới cổ bút */}
        <path
          d="M 22 -11 C 28 -3, 43 -4, 52 -12 C 60 -19, 64 -26, 56 -32 C 47 -37, 30 -20, 22 -11 Z"
          fill="#F3C6A5"
          stroke="#A66E4E"
          strokeWidth="1.3"
        />

        {/* Mu & lòng bàn tay */}
        <path
          d="M 38 -48 C 52 -66, 82 -72, 106 -58 L 138 -36 L 108 2 C 82 -2, 56 -8, 42 -22 Z"
          fill="#FAD4B8"
          stroke="#A66E4E"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />

        {/* Ngón trỏ đặt trên sống bút */}
        <path
          d="M 48 -52 C 36 -45, 22 -34, 17 -26 C 14 -21, 18 -16, 24 -18 C 33 -21, 49 -31, 62 -39"
          fill="#FCE0C8"
          stroke="#A66E4E"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <ellipse
          cx="20.5"
          cy="-22.5"
          rx="3.1"
          ry="2.1"
          transform="rotate(-36 20.5 -22.5)"
          fill="#FFF7ED"
          stroke="#C28B6B"
          strokeWidth="0.8"
        />

        {/* Ngón cái giữ thân bút */}
        <path
          d="M 55 -28 C 42 -26, 29 -22, 24 -16 C 20 -11, 24 -5, 32 -7 C 44 -9, 59 -14, 70 -20"
          fill="#FAD4B8"
          stroke="#A66E4E"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Cổ tay áo (bạc kim loại nếu là Máy AI, trắng ngà nếu là Người chơi) */}
        <path
          d="M 104 -62 L 142 -32 L 152 -42 L 114 -72 Z"
          fill={isRobot ? '#CBD5E1' : '#FFFDF9'}
          stroke={isRobot ? '#475569' : '#D6C9B4'}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Tay áo Xanh Ngọc (`teal-600`) vươn từ góc trên phải */}
        <path
          d="M 114 -72 L 152 -42 L 214 -90 L 172 -126 Z"
          fill="#0D9488"
          stroke="#115E59"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />

        {/* Chi tiết viền mạch công nghệ & đèn LED Robot khi đấu với Máy AI */}
        {isRobot ? (
          <g>
            <path
              d="M 136 -66 L 164 -88 L 182 -82"
              fill="none"
              stroke="#99F6E4"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="164" cy="-88" r="2.8" fill="#5EEAD4" />
            <circle cx="126" cy="-52" r="2.6" fill="#2DD4BF" stroke="#0F766E" strokeWidth="0.9" />
            <circle cx="135" cy="-45" r="2.6" fill="#FBBF24" stroke="#78350F" strokeWidth="0.9" />
          </g>
        ) : (
          <circle cx="131" cy="-49" r="2.7" fill="#2DD4BF" stroke="#115E59" strokeWidth="1" />
        )}
      </g>
    </g>
  )
}

export function CaroPaperBoard({
  board,
  lastMove,
  winningLine,
  activePenAnim,
  currentTurnMark,
  myMark,
  isOpponentAi,
  canInteract,
  onSelectCell,
}: CaroPaperBoardProps) {
  const [hoverCell, setHoverCell] = useState<CaroCoord | null>(null)

  const cellCenterX = (col: number) => MARGIN_LEFT + col * CELL_UNIT + CELL_UNIT / 2
  const cellCenterY = (row: number) => MARGIN_TOP + row * CELL_UNIT + CELL_UNIT / 2

  const winCellsSet = new Set<string>(
    winningLine ? winningLine.cells.map((c) => `${c.row}:${c.col}`) : [],
  )

  const xIsRobot = isOpponentAi && myMark !== 'X'
  const oIsRobot = isOpponentAi && myMark !== 'O'

  const isWritingX = activePenAnim?.mark === 'X'
  const isWritingO = activePenAnim?.mark === 'O'

  // 1. Tọa độ Cánh tay Quân X (Góc dưới bên trái • Tay Cam • Bút X)
  let handXX = MARGIN_LEFT + 18
  let handXY = MARGIN_TOP + GRID_SPAN - 12

  if (isWritingX && activePenAnim) {
    handXX = cellCenterX(activePenAnim.col)
    handXY = cellCenterY(activePenAnim.row)
  } else if (
    canInteract &&
    myMark === 'X' &&
    hoverCell &&
    board[hoverCell.row]?.[hoverCell.col] === null
  ) {
    handXX = cellCenterX(hoverCell.col) - 12
    handXY = cellCenterY(hoverCell.row) + 12
  } else if (currentTurnMark === 'X') {
    handXX = MARGIN_LEFT + 34
    handXY = MARGIN_TOP + GRID_SPAN - 26
  }

  // 2. Tọa độ Cánh tay Quân O (Góc trên bên phải • Tay Ngọc • Bút O)
  let handOX = MARGIN_LEFT + GRID_SPAN - 18
  let handOY = MARGIN_TOP + 14

  if (isWritingO && activePenAnim) {
    handOX = cellCenterX(activePenAnim.col)
    handOY = cellCenterY(activePenAnim.row)
  } else if (
    canInteract &&
    myMark === 'O' &&
    hoverCell &&
    board[hoverCell.row]?.[hoverCell.col] === null
  ) {
    handOX = cellCenterX(hoverCell.col) + 12
    handOY = cellCenterY(hoverCell.row) - 12
  } else if (currentTurnMark === 'O') {
    handOX = MARGIN_LEFT + GRID_SPAN - 34
    handOY = MARGIN_TOP + 28
  }

  return (
    <div className="relative mx-auto flex w-full max-w-[650px] items-center justify-center">
      {/* Khung trang sổ tay kẻ ô trắng ngà ấm áp */}
      <div className="relative aspect-square w-full overflow-hidden rounded-3xl border-2 border-[#DFD5C5] bg-[#FFFDF9] p-1.5 shadow-md sm:p-2.5">
        {/* Gáy lò xo trang trí nhẹ ở mép trên trang giấy */}
        <div className="pointer-events-none absolute top-1.5 right-8 left-8 flex justify-between opacity-45">
          {Array.from({ length: 12 }).map((_, i) => (
            <span
              key={i}
              className="h-2 w-2 rounded-full border border-[#C8BCA8] bg-[#FAF7F2]"
            />
          ))}
        </div>

        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="h-full w-full select-none"
          onMouseLeave={() => setHoverCell(null)}
        >
          {/* Nền giấy kẻ ô trắng ngà */}
          <rect
            x={MARGIN_LEFT}
            y={MARGIN_TOP}
            width={GRID_SPAN}
            height={GRID_SPAN}
            rx={6}
            fill="#FFFDF9"
            stroke="#CFC3B0"
            strokeWidth={2}
          />

          {/* Nhãn cột A - O & hàng 1 - 15 */}
          {COL_LABELS.map((label, c) => (
            <text
              key={`col-${label}`}
              x={cellCenterX(c)}
              y={MARGIN_TOP - 10}
              textAnchor="middle"
              className="fill-stone-400 font-mono text-[11px] font-bold"
            >
              {label}
            </text>
          ))}
          {Array.from({ length: CARO_BOARD_SIZE }).map((_, r) => (
            <text
              key={`row-${r}`}
              x={MARGIN_LEFT - 14}
              y={cellCenterY(r) + 4}
              textAnchor="middle"
              className="fill-stone-400 font-mono text-[10px] font-bold"
            >
              {r + 1}
            </text>
          ))}

          {/* Hệ thống đường kẻ ô vuông 15x15 (#E6DFD3) */}
          {Array.from({ length: CARO_BOARD_SIZE - 1 }).map((_, idx) => {
            const offset = (idx + 1) * CELL_UNIT
            return (
              <g key={`grid-${idx}`}>
                <line
                  x1={MARGIN_LEFT + offset}
                  y1={MARGIN_TOP}
                  x2={MARGIN_LEFT + offset}
                  y2={MARGIN_TOP + GRID_SPAN}
                  stroke="#E6DFD3"
                  strokeWidth={1.25}
                />
                <line
                  x1={MARGIN_LEFT}
                  y1={MARGIN_TOP + offset}
                  x2={MARGIN_LEFT + GRID_SPAN}
                  y2={MARGIN_TOP + offset}
                  stroke="#E6DFD3"
                  strokeWidth={1.25}
                />
              </g>
            )
          })}

          {/* 5 điểm sao định vị trên bàn cờ 15x15 */}
          {STAR_POINTS.map(([sr, sc]) => (
            <circle
              key={`star-${sr}-${sc}`}
              cx={cellCenterX(sc)}
              cy={cellCenterY(sr)}
              r={2.8}
              fill="#D4C8B4"
            />
          ))}

          {/* Đánh dấu nổi bật ô vừa đánh mới nhất */}
          {lastMove && (
            <rect
              x={MARGIN_LEFT + lastMove.col * CELL_UNIT + 2}
              y={MARGIN_TOP + lastMove.row * CELL_UNIT + 2}
              width={CELL_UNIT - 4}
              height={CELL_UNIT - 4}
              rx={7}
              fill="#FEF3C7"
              stroke="#F59E0B"
              strokeWidth={1.5}
              opacity={0.84}
            />
          )}

          {/* Tô sáng 5 quân tạo thành đường chiến thắng */}
          {winningLine?.cells.map((cell) => (
            <rect
              key={`win-bg-${cell.row}-${cell.col}`}
              x={MARGIN_LEFT + cell.col * CELL_UNIT + 2}
              y={MARGIN_TOP + cell.row * CELL_UNIT + 2}
              width={CELL_UNIT - 4}
              height={CELL_UNIT - 4}
              rx={7}
              fill={winningLine.mark === 'X' ? '#FDE68A' : '#CCFBF1'}
              stroke={winningLine.mark === 'X' ? '#D97706' : '#0D9488'}
              strokeWidth={1.8}
            />
          ))}

          {/* Bóng mờ xem trước (Ghost Preview) khi rê chuột vào ô trống trong lượt của mình */}
          {canInteract &&
            hoverCell &&
            board[hoverCell.row]?.[hoverCell.col] === null && (
              <g opacity={0.28} pointerEvents="none">
                {myMark === 'X' ? (
                  <>
                    <line
                      x1={cellCenterX(hoverCell.col) - 10}
                      y1={cellCenterY(hoverCell.row) - 10}
                      x2={cellCenterX(hoverCell.col) + 10}
                      y2={cellCenterY(hoverCell.row) + 10}
                      stroke="#D97706"
                      strokeWidth={3.4}
                      strokeLinecap="round"
                    />
                    <line
                      x1={cellCenterX(hoverCell.col) + 10}
                      y1={cellCenterY(hoverCell.row) - 10}
                      x2={cellCenterX(hoverCell.col) - 10}
                      y2={cellCenterY(hoverCell.row) + 10}
                      stroke="#D97706"
                      strokeWidth={3.4}
                      strokeLinecap="round"
                    />
                  </>
                ) : (
                  <circle
                    cx={cellCenterX(hoverCell.col)}
                    cy={cellCenterY(hoverCell.row)}
                    r={11}
                    fill="none"
                    stroke="#0D9488"
                    strokeWidth={3.4}
                  />
                )}
              </g>
            )}

          {/* Các quân cờ X (amber-600) và O (teal-600) với hiệu ứng nét vẽ tự nhiên */}
          {board.map((rowArr, r) =>
            rowArr.map((cellMark, c) => {
              if (!cellMark) return null
              const cx = cellCenterX(c)
              const cy = cellCenterY(r)
              const isJustDrawn =
                activePenAnim !== null &&
                activePenAnim.row === r &&
                activePenAnim.col === c
              const isWinCell = winCellsSet.has(`${r}:${c}`)
              const isLatest =
                lastMove !== null && lastMove.row === r && lastMove.col === c

              if (cellMark === 'X') {
                return (
                  <g
                    key={isJustDrawn ? `x-${r}-${c}-${activePenAnim.animKey}` : `x-${r}-${c}`}
                    pointerEvents="none"
                  >
                    <path
                      d={`M ${cx - 11.5} ${cy - 11.5} Q ${cx - 0.8} ${cy + 0.8} ${cx + 11.5} ${cy + 11.5}`}
                      fill="none"
                      stroke="#D97706"
                      strokeWidth={isWinCell ? 4.4 : 3.7}
                      strokeLinecap="round"
                      pathLength={100}
                      className={isJustDrawn ? 'caro-stroke-x1' : undefined}
                    />
                    <path
                      d={`M ${cx + 11.5} ${cy - 11.5} Q ${cx + 0.8} ${cy + 0.8} ${cx - 11.5} ${cy + 11.5}`}
                      fill="none"
                      stroke="#D97706"
                      strokeWidth={isWinCell ? 4.4 : 3.7}
                      strokeLinecap="round"
                      pathLength={100}
                      className={isJustDrawn ? 'caro-stroke-x2' : undefined}
                    />
                    {isLatest && !winningLine && (
                      <circle cx={cx + 13} cy={cy - 13} r={2.6} fill="#D97706" />
                    )}
                  </g>
                )
              }

              return (
                <g
                  key={isJustDrawn ? `o-${r}-${c}-${activePenAnim.animKey}` : `o-${r}-${c}`}
                  pointerEvents="none"
                >
                  <path
                    d={`M ${cx - 1.5} ${cy - 12} C ${cx + 11.5} ${cy - 12.5}, ${cx + 14} ${cy - 1}, ${cx + 11.5} ${cy + 8.5} C ${cx + 8.5} ${cy + 14}, ${cx - 7.5} ${cy + 14}, ${cx - 11.5} ${cy + 7.5} C ${cx - 14.5} ${cy - 1.5}, ${cx - 10.5} ${cy - 11.8}, ${cx + 1.5} ${cy - 11.5}`}
                    fill="none"
                    stroke="#0D9488"
                    strokeWidth={isWinCell ? 4.4 : 3.7}
                    strokeLinecap="round"
                    pathLength={100}
                    className={isJustDrawn ? 'caro-stroke-o' : undefined}
                  />
                  {isLatest && !winningLine && (
                    <circle cx={cx + 13} cy={cy - 13} r={2.6} fill="#0D9488" />
                  )}
                </g>
              )
            }),
          )}

          {/* Đường nối 5 quân chiến thắng */}
          {winningLine && winningLine.cells.length >= 2 && (
            <g pointerEvents="none">
              <line
                x1={cellCenterX(winningLine.cells[0].col)}
                y1={cellCenterY(winningLine.cells[0].row)}
                x2={cellCenterX(winningLine.cells[winningLine.cells.length - 1].col)}
                y2={cellCenterY(winningLine.cells[winningLine.cells.length - 1].row)}
                stroke={winningLine.mark === 'X' ? '#B45309' : '#0F766E'}
                strokeWidth={8}
                strokeLinecap="round"
                opacity={0.25}
              />
              <line
                x1={cellCenterX(winningLine.cells[0].col)}
                y1={cellCenterY(winningLine.cells[0].row)}
                x2={cellCenterX(winningLine.cells[winningLine.cells.length - 1].col)}
                y2={cellCenterY(winningLine.cells[winningLine.cells.length - 1].row)}
                stroke={winningLine.mark === 'X' ? '#D97706' : '#0D9488'}
                strokeWidth={4.5}
                strokeLinecap="round"
                pathLength={100}
                className="caro-win-strike"
              />
            </g>
          )}

          {/* Lưới tương tác bấm chọn ô 15x15 */}
          {Array.from({ length: CARO_BOARD_SIZE }).map((_, r) =>
            Array.from({ length: CARO_BOARD_SIZE }).map((__, c) => {
              const isEmpty = board[r]?.[c] === null
              const clickable = canInteract && isEmpty
              return (
                <rect
                  key={`hit-${r}-${c}`}
                  x={MARGIN_LEFT + c * CELL_UNIT}
                  y={MARGIN_TOP + r * CELL_UNIT}
                  width={CELL_UNIT}
                  height={CELL_UNIT}
                  fill="transparent"
                  className={clickable ? 'cursor-pointer' : 'cursor-default'}
                  onMouseEnter={() => {
                    if (clickable) setHoverCell({ row: r, col: c })
                  }}
                  onClick={() => {
                    if (clickable) onSelectCell(r, c)
                  }}
                />
              )
            }),
          )}

          {/* ==================== 2 CÁNH TAY CẦM BÚT RIÊNG BIỆT (X vs O) ==================== */}
          {/* 1. Cánh tay Quân O (Từ góc trên phải • Tay Ngọc • Bút O) */}
          <g
            pointerEvents="none"
            opacity={isWritingO || currentTurnMark === 'O' ? 1 : 0.72}
            style={{
              transform: `translate(${handOX}px, ${handOY}px)`,
              transition: isWritingO
                ? 'transform 175ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease'
                : 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
            }}
          >
            <HandOTopRightSvg
              key={isWritingO && activePenAnim ? `pen-o-${activePenAnim.animKey}` : 'pen-o-idle'}
              isWriting={Boolean(isWritingO)}
              isRobot={oIsRobot}
            />
          </g>

          {/* 2. Cánh tay Quân X (Từ góc dưới trái • Tay Cam • Bút X) */}
          <g
            pointerEvents="none"
            opacity={isWritingX || currentTurnMark === 'X' ? 1 : 0.72}
            style={{
              transform: `translate(${handXX}px, ${handXY}px)`,
              transition: isWritingX
                ? 'transform 175ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease'
                : 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
            }}
          >
            <HandXBottomLeftSvg
              key={isWritingX && activePenAnim ? `pen-x-${activePenAnim.animKey}` : 'pen-x-idle'}
              isWriting={Boolean(isWritingX)}
              isRobot={xIsRobot}
            />
          </g>
        </svg>
      </div>
    </div>
  )
}
