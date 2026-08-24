import {
  SPEED_BATCHES,
  buildPairPool,
  calculateMetrics,
  simulateWeek,
  type NumberPair,
} from './lotto'
import type {
  SimulationSpeed,
  SimulationStatus,
  WorkerInputMessage,
  WorkerOutputMessage,
} from './types'

const TICK_INTERVAL_MS = 100

interface WorkerContext {
  onmessage: ((event: MessageEvent<WorkerInputMessage>) => void) | null
  postMessage: (message: WorkerOutputMessage) => void
}

const workerContext = self as unknown as WorkerContext

let status: SimulationStatus = 'idle'
let speed: SimulationSpeed = 'fast'
let fixedNumbers: number[] = []
let pairPool: NumberPair[] = []
let weeks = 0
let latestDraw: number[] = []
let timer: ReturnType<typeof setTimeout> | null = null

function send(message: WorkerOutputMessage): void {
  workerContext.postMessage(message)
}

function clearScheduledBatch(): void {
  if (timer !== null) {
    clearTimeout(timer)
    timer = null
  }
}

function scheduleNextBatch(delay = TICK_INTERVAL_MS): void {
  clearScheduledBatch()
  timer = setTimeout(runBatch, delay)
}

function runBatch(): void {
  timer = null

  if (status !== 'running') {
    return
  }

  const batchSize = SPEED_BATCHES[speed]

  for (let index = 0; index < batchSize; index += 1) {
    const result = simulateWeek(fixedNumbers, pairPool)
    weeks += 1
    latestDraw = result.latestDraw

    if (result.winningTicket !== null) {
      status = 'won'
      send({
        type: 'won',
        ...calculateMetrics(weeks, latestDraw),
        winningTicket: result.winningTicket,
      })
      send({ type: 'status', status })
      return
    }
  }

  send({ type: 'progress', ...calculateMetrics(weeks, latestDraw) })
  scheduleNextBatch()
}

function resetSimulation(): void {
  clearScheduledBatch()
  status = 'idle'
  fixedNumbers = []
  pairPool = []
  weeks = 0
  latestDraw = []
}

workerContext.onmessage = ({ data }: MessageEvent<WorkerInputMessage>) => {
  switch (data.type) {
    case 'start': {
      resetSimulation()
      fixedNumbers = [...data.fixedNumbers].sort(
        (first, second) => first - second,
      )
      pairPool = buildPairPool(fixedNumbers)
      speed = data.speed
      status = 'running'
      send({ type: 'status', status })
      scheduleNextBatch(0)
      break
    }
    case 'pause': {
      if (status === 'running') {
        clearScheduledBatch()
        status = 'paused'
        send({ type: 'status', status })
      }
      break
    }
    case 'resume': {
      if (status === 'paused') {
        status = 'running'
        send({ type: 'status', status })
        scheduleNextBatch(0)
      }
      break
    }
    case 'set-speed': {
      speed = data.speed
      break
    }
    case 'reset': {
      resetSimulation()
      send({ type: 'status', status })
      break
    }
  }
}

export {}
