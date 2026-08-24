import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { WorkerInputMessage, WorkerOutputMessage } from './types'

class FakeWorker {
  static instances: FakeWorker[] = []

  onmessage: ((event: MessageEvent<WorkerOutputMessage>) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  messages: WorkerInputMessage[] = []
  terminated = false

  constructor() {
    FakeWorker.instances.push(this)
  }

  postMessage(message: WorkerInputMessage) {
    this.messages.push(message)
  }

  terminate() {
    this.terminated = true
  }

  emit(message: WorkerOutputMessage) {
    this.onmessage?.(new MessageEvent('message', { data: message }))
  }
}

describe('로또 시뮬레이터 화면', () => {
  beforeEach(() => {
    FakeWorker.instances = []
    vi.stubGlobal('Worker', FakeWorker)
  })

  it('정확히 네 숫자를 선택해야 시작할 수 있다', async () => {
    const user = userEvent.setup()
    render(<App />)

    const startButton = screen.getByRole('button', { name: '시뮬레이션 시작' })
    expect(startButton).toBeDisabled()

    for (const number of [1, 2, 3, 4]) {
      await user.click(screen.getByRole('button', { name: `${number}번 선택` }))
    }

    expect(startButton).toBeEnabled()
    expect(screen.getByLabelText('4개 중 4개 선택')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '5번 선택' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: '4번 선택 해제' }))
    expect(startButton).toBeDisabled()
  })

  it('선택 번호와 기본 빠름 속도로 Worker를 시작하고 번호를 잠근다', async () => {
    const user = userEvent.setup()
    render(<App />)

    for (const number of [4, 12, 27, 41]) {
      await user.click(screen.getByRole('button', { name: `${number}번 선택` }))
    }
    await user.click(screen.getByRole('button', { name: '시뮬레이션 시작' }))

    const worker = FakeWorker.instances[0]
    expect(worker.messages).toContainEqual({
      type: 'start',
      fixedNumbers: [4, 12, 27, 41],
      speed: 'fast',
    })
    expect(screen.getByRole('button', { name: '4번 선택 해제' })).toBeDisabled()
    expect(screen.getByText('1등을 찾는 중')).toBeInTheDocument()
  })

  it('일시정지, 재개, 속도 변경 메시지를 Worker에 보낸다', async () => {
    const user = userEvent.setup()
    render(<App />)

    for (const number of [1, 2, 3, 4]) {
      await user.click(screen.getByRole('button', { name: `${number}번 선택` }))
    }
    await user.click(screen.getByRole('button', { name: '시뮬레이션 시작' }))

    const worker = FakeWorker.instances[0]
    await user.click(screen.getByRole('button', { name: '잠시 멈춤' }))
    expect(worker.messages.at(-1)).toEqual({ type: 'pause' })
    expect(screen.getByText('잠시 멈췄어요')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '터보 10,000주' }))
    expect(worker.messages.at(-1)).toEqual({ type: 'set-speed', speed: 'turbo' })

    await user.click(screen.getByRole('button', { name: '계속하기' }))
    expect(worker.messages.at(-1)).toEqual({ type: 'resume' })
  })

  it('Worker의 당첨 결과와 누적 수치를 결과 카드에 표시한다', async () => {
    const user = userEvent.setup()
    render(<App />)

    for (const number of [1, 2, 3, 4]) {
      await user.click(screen.getByRole('button', { name: `${number}번 선택` }))
    }
    await user.click(screen.getByRole('button', { name: '시뮬레이션 시작' }))

    const worker = FakeWorker.instances[0]
    act(() => {
      worker.emit({
        type: 'won',
        weeks: 81_451,
        tickets: 8_145_100,
        spent: 8_145_100_000,
        latestDraw: [1, 2, 3, 4, 20, 45],
        winningTicket: [1, 2, 3, 4, 20, 45],
      })
    })

    const resultCard = screen
      .getByRole('heading', { name: '1등, 마침내 도착!' })
      .closest('section')

    expect(resultCard).not.toBeNull()
    expect(within(resultCard!).getByText('81,451주')).toBeInTheDocument()
    expect(within(resultCard!).getByText('8,145,100장')).toBeInTheDocument()
    expect(within(resultCard!).getByText('8,145,100,000원')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '같은 번호로 다시' })).toBeEnabled()
  })
})
