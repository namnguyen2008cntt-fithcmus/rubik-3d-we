export const CARO_BOARD_SIZE = 15

export type CaroMark = 'X' | 'O'
export type CaroCell = CaroMark | null
export type CaroBoard = CaroCell[][]

export interface CaroCoord {
  row: number
  col: number
}

export interface CaroPlacedMove extends CaroCoord {
  mark: CaroMark
}

export interface CaroWinningLine {
  cells: CaroCoord[]
  mark: CaroMark
}

export type RpsChoice = 'scissors' | 'rock' | 'paper'

export type CaroAiDifficulty = 'easy' | 'hard'
