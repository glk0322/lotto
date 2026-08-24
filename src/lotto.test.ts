import { describe, expect, it } from 'vitest'
import {
  SPEED_BATCHES,
  TICKETS_PER_WEEK,
  buildPairPool,
  calculateMetrics,
  drawLottoNumbers,
  generateWeeklyTickets,
  simulateWeek,
} from './lotto'

describe('로또 조합 엔진', () => {
  it('고정 번호를 제외한 41개 숫자로 820개의 고유한 쌍을 만든다', () => {
    const fixedNumbers = [1, 11, 21, 41]
    const pairPool = buildPairPool(fixedNumbers)
    const pairKeys = new Set(pairPool.map((pair) => pair.join('-')))

    expect(pairPool).toHaveLength(820)
    expect(pairKeys.size).toBe(820)

    for (const [first, second] of pairPool) {
      expect(first).toBeGreaterThanOrEqual(1)
      expect(second).toBeLessThanOrEqual(45)
      expect(first).toBeLessThan(second)
      expect(fixedNumbers).not.toContain(first)
      expect(fixedNumbers).not.toContain(second)
    }
  })

  it('매주 고정 번호를 포함한 서로 다른 티켓 100장을 만든다', () => {
    const fixedNumbers = [3, 12, 27, 44]
    const tickets = generateWeeklyTickets(fixedNumbers, () => 0.314159)
    const ticketKeys = new Set(tickets.map((ticket) => ticket.join('-')))

    expect(tickets).toHaveLength(TICKETS_PER_WEEK)
    expect(ticketKeys.size).toBe(TICKETS_PER_WEEK)

    for (const ticket of tickets) {
      expect(ticket).toHaveLength(6)
      expect(new Set(ticket).size).toBe(6)
      expect(ticket).toEqual([...ticket].sort((first, second) => first - second))
      for (const fixedNumber of fixedNumbers) {
        expect(ticket).toContain(fixedNumber)
      }
    }
  })

  it('주입한 난수에 따라 당첨 티켓을 결정적으로 재현한다', () => {
    const fixedNumbers = [1, 2, 3, 4]
    const result = simulateWeek(
      fixedNumbers,
      buildPairPool(fixedNumbers),
      () => 0,
    )

    expect(result.latestDraw).toEqual([1, 2, 3, 4, 5, 6])
    expect(result.winningTicket).toEqual([1, 2, 3, 4, 5, 6])
    expect(calculateMetrics(1, result.latestDraw)).toEqual({
      weeks: 1,
      tickets: 100,
      spent: 100_000,
      latestDraw: [1, 2, 3, 4, 5, 6],
    })
  })

  it('추첨 번호는 항상 1~45 사이의 고유한 여섯 숫자다', () => {
    const values = [0.91, 0.2, 0.73, 0.04, 0.56, 0.38]
    let index = 0
    const draw = drawLottoNumbers(() => values[index++ % values.length])

    expect(draw).toHaveLength(6)
    expect(new Set(draw).size).toBe(6)
    expect(draw[0]).toBeGreaterThanOrEqual(1)
    expect(draw[5]).toBeLessThanOrEqual(45)
  })

  it('속도별 처리량을 계획된 값으로 유지한다', () => {
    expect(SPEED_BATCHES).toEqual({
      normal: 100,
      fast: 1_000,
      turbo: 10_000,
    })
  })
})

