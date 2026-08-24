export type SimulationStatus = 'idle' | 'running' | 'paused' | 'won'

export type SimulationSpeed = 'normal' | 'fast' | 'turbo'

export interface SimulationMetrics {
  weeks: number
  tickets: number
  spent: number
  latestDraw: number[]
}

export type WorkerInputMessage =
  | {
      type: 'start'
      fixedNumbers: number[]
      speed: SimulationSpeed
    }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'set-speed'; speed: SimulationSpeed }
  | { type: 'reset' }

export type WorkerOutputMessage =
  | { type: 'status'; status: SimulationStatus }
  | ({ type: 'progress' } & SimulationMetrics)
  | ({ type: 'won'; winningTicket: number[] } & SimulationMetrics)
