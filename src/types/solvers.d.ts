declare module 'rubiks-cube-solver' {
  export interface RubiksCubeSolverPartitions {
    cross: string | string[]
    f2l: string | string[]
    oll: string
    pll: string
  }

  export interface RubiksCubeSolverOptions {
    partitioned?: boolean
  }

  function solver(cubeState: string, options: { partitioned: true }): RubiksCubeSolverPartitions
  function solver(cubeState: string, options?: { partitioned?: false }): string
  function solver(
    cubeState: string,
    options?: RubiksCubeSolverOptions,
  ): string | RubiksCubeSolverPartitions

  export default solver
}

declare module 'cubejs' {
  export interface CubeJSON {
    cp: number[]
    co: number[]
    ep: number[]
    eo: number[]
  }

  export default class Cube {
    constructor(other?: Cube | CubeJSON)
    static initSolver(): void
    static fromString(str: string): Cube
    static random(): Cube
    static inverse(alg: string): string

    isSolved(): boolean
    asString(): string
    move(alg: string): this
    solve(maxDepth?: number): string
    toJSON(): CubeJSON
    clone(): Cube
    identity(): this
  }
}
