import type { SimulationMetrics, SimulationSpeed } from './types'

export const LOTTO_NUMBER_COUNT = 45
export const FIXED_NUMBER_COUNT = 4
export const TICKETS_PER_WEEK = 100
export const TICKET_PRICE = 1_000
export const TOTAL_LOTTO_COMBINATIONS = 8_145_060
export const EXPECTED_WEEKS = Math.ceil(
  TOTAL_LOTTO_COMBINATIONS / TICKETS_PER_WEEK,
)

export const SPEED_BATCHES: Record<SimulationSpeed, number> = {
  normal: 100,
  fast: 1_000,
  turbo: 10_000,
}

export type RandomSource = () => number
export type NumberPair = readonly [number, number]

export interface WeekResult {
  latestDraw: number[]
  winningTicket: number[] | null
}

const allNumbers = Array.from(
  { length: LOTTO_NUMBER_COUNT },
  (_, index) => index + 1,
)

function getRandomOffset(rng: RandomSource, remaining: number): number {
  const randomValue = Math.max(0, Math.min(rng(), 1 - Number.EPSILON))
  return Math.floor(randomValue * remaining)
}

export function assertFixedNumbers(fixedNumbers: readonly number[]): void {
  if (fixedNumbers.length !== FIXED_NUMBER_COUNT) {
    throw new Error('고정 번호는 정확히 4개여야 합니다.')
  }

  const uniqueNumbers = new Set(fixedNumbers)
  const isInRange = fixedNumbers.every(
    (number) => number >= 1 && number <= LOTTO_NUMBER_COUNT,
  )

  if (uniqueNumbers.size !== FIXED_NUMBER_COUNT || !isInRange) {
    throw new Error('고정 번호는 1부터 45 사이의 서로 다른 숫자여야 합니다.')
  }
}

export function sampleWithoutReplacement<T>(
  values: readonly T[],
  count: number,
  rng: RandomSource = Math.random,
): T[] {
  if (!Number.isInteger(count) || count < 0 || count > values.length) {
    throw new Error('추출 개수가 올바르지 않습니다.')
  }

  const pool = [...values]

  for (let index = 0; index < count; index += 1) {
    const swapIndex =
      index + getRandomOffset(rng, pool.length - index)
    ;[pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]]
  }

  return pool.slice(0, count)
}

export function drawLottoNumbers(rng: RandomSource = Math.random): number[] {
  return sampleWithoutReplacement(allNumbers, 6, rng).sort(
    (first, second) => first - second,
  )
}

export function buildPairPool(
  fixedNumbers: readonly number[],
): NumberPair[] {
  assertFixedNumbers(fixedNumbers)

  const fixedSet = new Set(fixedNumbers)
  const availableNumbers = allNumbers.filter((number) => !fixedSet.has(number))
  const pairs: NumberPair[] = []

  for (let first = 0; first < availableNumbers.length - 1; first += 1) {
    for (let second = first + 1; second < availableNumbers.length; second += 1) {
      pairs.push([availableNumbers[first], availableNumbers[second]])
    }
  }

  return pairs
}

export function generateWeeklyTickets(
  fixedNumbers: readonly number[],
  rng: RandomSource = Math.random,
  pairPool = buildPairPool(fixedNumbers),
): number[][] {
  const selectedPairs = sampleWithoutReplacement(
    pairPool,
    TICKETS_PER_WEEK,
    rng,
  )

  return selectedPairs.map((pair) =>
    [...fixedNumbers, pair[0], pair[1]].sort((first, second) => first - second),
  )
}

export function simulateWeek(
  fixedNumbers: readonly number[],
  pairPool: readonly NumberPair[],
  rng: RandomSource = Math.random,
): WeekResult {
  const latestDraw = drawLottoNumbers(rng)
  const selectedPairs = sampleWithoutReplacement(
    pairPool,
    TICKETS_PER_WEEK,
    rng,
  )
  const fixedSet = new Set(fixedNumbers)

  for (const fixedNumber of fixedNumbers) {
    if (!latestDraw.includes(fixedNumber)) {
      return { latestDraw, winningTicket: null }
    }
  }

  const remainingDrawNumbers = latestDraw.filter(
    (number) => !fixedSet.has(number),
  )

  if (remainingDrawNumbers.length !== 2) {
    return { latestDraw, winningTicket: null }
  }

  const hasWinningPair = selectedPairs.some(
    ([first, second]) =>
      first === remainingDrawNumbers[0] && second === remainingDrawNumbers[1],
  )

  return {
    latestDraw,
    winningTicket: hasWinningPair ? [...latestDraw] : null,
  }
}

export function calculateMetrics(
  weeks: number,
  latestDraw: readonly number[] = [],
): SimulationMetrics {
  const tickets = weeks * TICKETS_PER_WEEK

  return {
    weeks,
    tickets,
    spent: tickets * TICKET_PRICE,
    latestDraw: [...latestDraw],
  }
}
