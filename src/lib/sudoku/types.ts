export type SudokuDifficulty = 'easy' | 'medium' | 'hard'

/** Giá trị 0 biểu thị ô trống; 1..9 là chữ số đã điền */
export type SudokuGrid = number[][]

/** Ma trận 9x9 lưu bitmask ghi chú nháp (bit `1 << d` bật nếu ô có ghi chú số `d` từ 1..9) */
export type SudokuNotesGrid = number[][]

export interface SudokuCoord {
  row: number
  col: number
}

export interface SudokuPuzzleData {
  puzzle: SudokuGrid
  solution: SudokuGrid
  difficulty: SudokuDifficulty
  givenCount: number
}

export interface SudokuHistorySnapshot {
  values: SudokuGrid
  notes: SudokuNotesGrid
}

export interface SudokuDifficultyConfig {
  id: SudokuDifficulty
  label: string
  minClues: number
  maxClues: number
  baseXp: number
  subtitle: string
}

export const SUDOKU_DIFFICULTIES: readonly SudokuDifficulty[] = ['easy', 'medium', 'hard']

export const SUDOKU_DIFFICULTY_META: Record<SudokuDifficulty, SudokuDifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Dễ',
    minClues: 36,
    maxClues: 40,
    baseXp: 25,
    subtitle: '36–40 ô mở sẵn • Khởi động nhẹ nhàng',
  },
  medium: {
    id: 'medium',
    label: 'Trung bình',
    minClues: 30,
    maxClues: 33,
    baseXp: 45,
    subtitle: '30–33 ô mở sẵn • Suy luận kết hợp',
  },
  hard: {
    id: 'hard',
    label: 'Khó',
    minClues: 24,
    maxClues: 27,
    baseXp: 80,
    subtitle: '24–27 ô mở sẵn • Thử thách cao thủ',
  },
}
