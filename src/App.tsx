import { useEffect, useRef, useState } from 'react'
import {
  EXPECTED_WEEKS,
  FIXED_NUMBER_COUNT,
  TICKETS_PER_WEEK,
} from './lotto'
import type {
  SimulationMetrics,
  SimulationSpeed,
  SimulationStatus,
  WorkerInputMessage,
  WorkerOutputMessage,
} from './types'

const LOTTO_NUMBERS = Array.from({ length: 45 }, (_, index) => index + 1)

const INITIAL_METRICS: SimulationMetrics = {
  weeks: 0,
  tickets: 0,
  spent: 0,
  latestDraw: [],
}

const SPEED_OPTIONS: Array<{
  value: SimulationSpeed
  label: string
  detail: string
}> = [
  { value: 'normal', label: '보통', detail: '100주' },
  { value: 'fast', label: '빠름', detail: '1,000주' },
  { value: 'turbo', label: '터보', detail: '10,000주' },
]

const integerFormatter = new Intl.NumberFormat('ko-KR')
const yearFormatter = new Intl.NumberFormat('ko-KR', {
  maximumFractionDigits: 1,
})

function formatInteger(value: number): string {
  return integerFormatter.format(value)
}

function formatYears(weeks: number): string {
  return yearFormatter.format(weeks / 52)
}

function getBallColor(number: number): string {
  if (number <= 10) return 'yellow'
  if (number <= 20) return 'blue'
  if (number <= 30) return 'red'
  if (number <= 40) return 'gray'
  return 'green'
}

interface LottoBallProps {
  number: number
  small?: boolean
  fixed?: boolean
}

function LottoBall({ number, small = false, fixed = false }: LottoBallProps) {
  const className = [
    'lotto-ball',
    `lotto-ball--${getBallColor(number)}`,
    small ? 'lotto-ball--small' : '',
    fixed ? 'lotto-ball--fixed' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return <span className={className}>{number}</span>
}

interface MetricCardProps {
  eyebrow: string
  value: string
  unit: string
  accent?: boolean
}

function MetricCard({ eyebrow, value, unit, accent = false }: MetricCardProps) {
  return (
    <article className={`metric-card${accent ? ' metric-card--accent' : ''}`}>
      <span>{eyebrow}</span>
      <strong>
        {value}
        <small>{unit}</small>
      </strong>
    </article>
  )
}

interface NumberPickerProps {
  selectedNumbers: number[]
  locked: boolean
  onToggle: (number: number) => void
  onClear: () => void
}

function NumberPicker({
  selectedNumbers,
  locked,
  onToggle,
  onClear,
}: NumberPickerProps) {
  const selectionComplete = selectedNumbers.length === FIXED_NUMBER_COUNT

  return (
    <section className="card number-card" aria-labelledby="number-picker-title">
      <div className="section-heading">
        <div>
          <span className="step-label">STEP 01</span>
          <h2 id="number-picker-title">운명의 숫자 네 개</h2>
        </div>
        <div
          className={`selection-count${selectionComplete ? ' is-complete' : ''}`}
          aria-label={`${FIXED_NUMBER_COUNT}개 중 ${selectedNumbers.length}개 선택`}
        >
          <strong>{selectedNumbers.length}</strong>
          <span>/{FIXED_NUMBER_COUNT}</span>
        </div>
      </div>

      <p className="section-description" id="selection-help">
        고른 숫자는 매주 구매하는 100장 모두에 고정됩니다.
      </p>

      <div className="number-grid" aria-describedby="selection-help">
        {LOTTO_NUMBERS.map((number) => {
          const selected = selectedNumbers.includes(number)
          const disabled =
            locked || (!selected && selectedNumbers.length >= FIXED_NUMBER_COUNT)

          return (
            <button
              className={`number-button number-button--${getBallColor(number)}${selected ? ' is-selected' : ''}`}
              type="button"
              key={number}
              aria-label={`${number}번${selected ? ' 선택 해제' : ' 선택'}`}
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => onToggle(number)}
            >
              {number}
            </button>
          )
        })}
      </div>

      <div className="picker-footer">
        <div className="picked-numbers" aria-live="polite">
          {selectedNumbers.length > 0 ? (
            selectedNumbers.map((number) => (
              <LottoBall number={number} small key={number} />
            ))
          ) : (
            <span className="empty-selection">아직 고른 숫자가 없어요</span>
          )}
        </div>
        <button
          className="text-button"
          type="button"
          onClick={onClear}
          disabled={locked || selectedNumbers.length === 0}
        >
          전체 해제
        </button>
      </div>

      {locked ? (
        <p className="lock-notice">
          <span aria-hidden="true">●</span> 시뮬레이션 중에는 번호가 고정됩니다.
        </p>
      ) : null}
    </section>
  )
}

interface SpeedControlProps {
  speed: SimulationSpeed
  onChange: (speed: SimulationSpeed) => void
}

function SpeedControl({ speed, onChange }: SpeedControlProps) {
  return (
    <fieldset className="speed-control">
      <legend>진행 속도</legend>
      <div className="speed-options">
        {SPEED_OPTIONS.map((option) => (
          <button
            type="button"
            key={option.value}
            className={speed === option.value ? 'is-active' : ''}
            aria-pressed={speed === option.value}
            onClick={() => onChange(option.value)}
          >
            <strong>{option.label}</strong>
            <span>{option.detail}</span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

interface RunningPanelProps {
  status: 'running' | 'paused'
  metrics: SimulationMetrics
  speed: SimulationSpeed
  selectedNumbers: number[]
  onSpeedChange: (speed: SimulationSpeed) => void
  onPauseToggle: () => void
  onReset: () => void
}

function RunningPanel({
  status,
  metrics,
  speed,
  selectedNumbers,
  onSpeedChange,
  onPauseToggle,
  onReset,
}: RunningPanelProps) {
  const isPaused = status === 'paused'

  return (
    <section className="card simulation-card active-simulation" aria-labelledby="simulation-title">
      <div className="simulation-header">
        <div>
          <span className="step-label">STEP 02</span>
          <h2 id="simulation-title">
            {isPaused ? '잠시 멈췄어요' : '1등을 찾는 중'}
          </h2>
        </div>
        <div className={`live-badge${isPaused ? ' is-paused' : ''}`} role="status">
          <span aria-hidden="true" />
          {isPaused ? 'PAUSED' : 'LIVE'}
        </div>
      </div>

      <div className="fixed-row">
        <span>나의 고정 번호</span>
        <div>
          {selectedNumbers.map((number) => (
            <LottoBall number={number} small key={number} />
          ))}
        </div>
      </div>

      <div className="metrics-grid">
        <MetricCard
          eyebrow="지나온 시간"
          value={formatInteger(metrics.weeks)}
          unit="주"
        />
        <MetricCard
          eyebrow="약 경과 연수"
          value={formatYears(metrics.weeks)}
          unit="년"
        />
        <MetricCard
          eyebrow="구매한 복권"
          value={formatInteger(metrics.tickets)}
          unit="장"
        />
        <MetricCard
          eyebrow="누적 비용"
          value={formatInteger(metrics.spent)}
          unit="원"
          accent
        />
      </div>

      <div className="latest-draw">
        <div className="latest-draw-heading">
          <span>최근 추첨 번호</span>
          <small>{formatInteger(metrics.weeks)}주차</small>
        </div>
        <div className="draw-balls" aria-label="최근 추첨 번호">
          {metrics.latestDraw.length === 6 ? (
            metrics.latestDraw.map((number) => (
              <LottoBall number={number} key={number} />
            ))
          ) : (
            Array.from({ length: 6 }, (_, index) => (
              <span className="lotto-ball lotto-ball--placeholder" key={index}>
                –
              </span>
            ))
          )}
        </div>
      </div>

      <SpeedControl speed={speed} onChange={onSpeedChange} />

      <div className="simulation-actions">
        <button className="primary-button" type="button" onClick={onPauseToggle}>
          <span aria-hidden="true">{isPaused ? '▶' : 'Ⅱ'}</span>
          {isPaused ? '계속하기' : '잠시 멈춤'}
        </button>
        <button className="secondary-button" type="button" onClick={onReset}>
          처음부터
        </button>
      </div>
    </section>
  )
}

interface WonPanelProps {
  metrics: SimulationMetrics
  selectedNumbers: number[]
  winningTicket: number[]
  onRestart: () => void
  onNewNumbers: () => void
}

function WonPanel({
  metrics,
  selectedNumbers,
  winningTicket,
  onRestart,
  onNewNumbers,
}: WonPanelProps) {
  const fixedSet = new Set(selectedNumbers)

  return (
    <section className="card simulation-card won-card" aria-labelledby="won-title">
      <div className="confetti confetti--one" aria-hidden="true" />
      <div className="confetti confetti--two" aria-hidden="true" />
      <div className="confetti confetti--three" aria-hidden="true" />

      <div className="win-kicker">SIMULATION COMPLETE</div>
      <div className="trophy-mark" aria-hidden="true">★</div>
      <h2 id="won-title">1등, 마침내 도착!</h2>
      <p>
        매주 {TICKETS_PER_WEEK}장씩 쉼 없이 달려 이 조합을 만났어요.
      </p>

      <div className="winning-ticket">
        <span>1등 당첨 티켓</span>
        <div className="draw-balls" aria-label="1등 당첨 티켓">
          {winningTicket.map((number) => (
            <LottoBall number={number} fixed={fixedSet.has(number)} key={number} />
          ))}
        </div>
        <small><i /> 테두리가 있는 공은 내가 고른 고정 번호예요</small>
      </div>

      <div className="win-summary">
        <div>
          <span>걸린 시간</span>
          <strong>{formatInteger(metrics.weeks)}주</strong>
          <small>약 {formatYears(metrics.weeks)}년</small>
        </div>
        <div>
          <span>구매한 복권</span>
          <strong>{formatInteger(metrics.tickets)}장</strong>
          <small>매주 {TICKETS_PER_WEEK}장</small>
        </div>
        <div>
          <span>누적 비용</span>
          <strong>{formatInteger(metrics.spent)}원</strong>
          <small>1게임 1,000원</small>
        </div>
      </div>

      <div className="simulation-actions">
        <button className="primary-button" type="button" onClick={onRestart}>
          같은 번호로 다시
        </button>
        <button className="secondary-button" type="button" onClick={onNewNumbers}>
          새 번호 고르기
        </button>
      </div>
    </section>
  )
}

interface IdlePanelProps {
  selectedNumbers: number[]
  errorMessage: string
  onStart: () => void
}

function IdlePanel({ selectedNumbers, errorMessage, onStart }: IdlePanelProps) {
  const ready = selectedNumbers.length === FIXED_NUMBER_COUNT

  return (
    <section className="card simulation-card idle-card" aria-labelledby="ready-title">
      <span className="step-label">STEP 02</span>
      <div className="idle-illustration" aria-hidden="true">
        <span>1</span>
        <span>등</span>
      </div>
      <h2 id="ready-title">{ready ? '출발할 준비가 됐어요' : '네 숫자를 기다리고 있어요'}</h2>
      <p>
        {ready
          ? '매주 새로운 100개 조합으로 1등이 나올 때까지 달려볼게요.'
          : '왼쪽 번호판에서 마음에 드는 숫자 네 개를 먼저 골라주세요.'}
      </p>

      <div className="idle-facts">
        <div>
          <span>매주 구매</span>
          <strong>100장</strong>
        </div>
        <div>
          <span>주당 비용</span>
          <strong>100,000원</strong>
        </div>
        <div>
          <span>멈추는 순간</span>
          <strong>6개 일치</strong>
        </div>
      </div>

      {errorMessage ? <p className="error-message" role="alert">{errorMessage}</p> : null}

      <button
        className="primary-button start-button"
        type="button"
        disabled={!ready}
        onClick={onStart}
      >
        시뮬레이션 시작
        <span aria-hidden="true">→</span>
      </button>
    </section>
  )
}

export default function App() {
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([])
  const [status, setStatus] = useState<SimulationStatus>('idle')
  const [speed, setSpeed] = useState<SimulationSpeed>('fast')
  const [metrics, setMetrics] = useState<SimulationMetrics>(INITIAL_METRICS)
  const [winningTicket, setWinningTicket] = useState<number[]>([])
  const [errorMessage, setErrorMessage] = useState('')
  const workerRef = useRef<Worker | null>(null)

  useEffect(() => {
    let worker: Worker

    try {
      worker = new Worker(new URL('./lotto.worker.ts', import.meta.url), {
        type: 'module',
      })
    } catch {
      setErrorMessage('이 브라우저에서는 시뮬레이션 엔진을 시작할 수 없어요.')
      return undefined
    }

    workerRef.current = worker
    worker.onmessage = ({ data }: MessageEvent<WorkerOutputMessage>) => {
      if (data.type === 'status') {
        setStatus(data.status)
        return
      }

      const nextMetrics: SimulationMetrics = {
        weeks: data.weeks,
        tickets: data.tickets,
        spent: data.spent,
        latestDraw: data.latestDraw,
      }
      setMetrics(nextMetrics)

      if (data.type === 'won') {
        setWinningTicket(data.winningTicket)
        setStatus('won')
      }
    }
    worker.onerror = () => {
      setStatus('idle')
      setErrorMessage('시뮬레이션 중 문제가 생겼어요. 다시 시작해 주세요.')
    }

    return () => {
      worker.terminate()
      workerRef.current = null
    }
  }, [])

  const sendToWorker = (message: WorkerInputMessage) => {
    workerRef.current?.postMessage(message)
  }

  const resetView = (clearNumbers: boolean) => {
    sendToWorker({ type: 'reset' })
    setStatus('idle')
    setMetrics(INITIAL_METRICS)
    setWinningTicket([])
    setErrorMessage('')

    if (clearNumbers) {
      setSelectedNumbers([])
    }
  }

  const startSimulation = () => {
    if (selectedNumbers.length !== FIXED_NUMBER_COUNT || workerRef.current === null) {
      return
    }

    setMetrics(INITIAL_METRICS)
    setWinningTicket([])
    setErrorMessage('')
    setStatus('running')
    sendToWorker({
      type: 'start',
      fixedNumbers: selectedNumbers,
      speed,
    })
  }

  const toggleNumber = (number: number) => {
    if (status !== 'idle') return

    setSelectedNumbers((currentNumbers) => {
      if (currentNumbers.includes(number)) {
        return currentNumbers.filter((currentNumber) => currentNumber !== number)
      }

      if (currentNumbers.length >= FIXED_NUMBER_COUNT) {
        return currentNumbers
      }

      return [...currentNumbers, number].sort((first, second) => first - second)
    })
  }

  const changeSpeed = (nextSpeed: SimulationSpeed) => {
    setSpeed(nextSpeed)
    sendToWorker({ type: 'set-speed', speed: nextSpeed })
  }

  const togglePause = () => {
    if (status === 'running') {
      setStatus('paused')
      sendToWorker({ type: 'pause' })
    } else if (status === 'paused') {
      setStatus('running')
      sendToWorker({ type: 'resume' })
    }
  }

  const selectionLocked = status !== 'idle'

  return (
    <div className="app-shell">
      <header className="hero">
        <nav className="topbar" aria-label="서비스 정보">
          <a className="brand" href="#top" aria-label="로또 랩 처음으로">
            <span aria-hidden="true">4</span>
            LOTTO LAB
          </a>
          <span className="simulation-only">실제 구매 없는 확률 실험</span>
        </nav>

        <div className="hero-content" id="top">
          <p className="hero-kicker">LOTTO 6/45 SIMULATOR</p>
          <h1>
            네 숫자로,
            <br />
            <em>1등까지.</em>
          </h1>
          <p className="hero-description">
            숫자 네 개를 고르면 매주 100장씩.
            <br />
            행운이 올 때까지 시간을 빠르게 돌려보세요.
          </p>
        </div>
        <div className="hero-orbit hero-orbit--one" aria-hidden="true">07</div>
        <div className="hero-orbit hero-orbit--two" aria-hidden="true">45</div>
        <div className="hero-line" aria-hidden="true" />
      </header>

      <main className="main-content">
        <div className="workspace">
          <NumberPicker
            selectedNumbers={selectedNumbers}
            locked={selectionLocked}
            onToggle={toggleNumber}
            onClear={() => setSelectedNumbers([])}
          />

          {status === 'idle' ? (
            <IdlePanel
              selectedNumbers={selectedNumbers}
              errorMessage={errorMessage}
              onStart={startSimulation}
            />
          ) : status === 'won' ? (
            <WonPanel
              metrics={metrics}
              selectedNumbers={selectedNumbers}
              winningTicket={winningTicket}
              onRestart={startSimulation}
              onNewNumbers={() => resetView(true)}
            />
          ) : (
            <RunningPanel
              status={status}
              metrics={metrics}
              speed={speed}
              selectedNumbers={selectedNumbers}
              onSpeedChange={changeSpeed}
              onPauseToggle={togglePause}
              onReset={() => resetView(true)}
            />
          )}
        </div>

        <aside className="probability-note" aria-labelledby="probability-title">
          <div className="probability-symbol" aria-hidden="true">1</div>
          <div>
            <span className="step-label">잠깐, 확률 이야기</span>
            <h2 id="probability-title">100장을 사도 평균은 약 81,451주</h2>
            <p>
              매주 서로 다른 100장을 사면 1등 확률은 <strong>100 / 8,145,060</strong>.
              평균적으로 약 <strong>{formatInteger(EXPECTED_WEEKS)}주</strong>, 무려 1,566년을
              기다려야 해요. 이번 결과는 그보다 훨씬 빠를 수도, 느릴 수도 있습니다.
            </p>
          </div>
          <div className="probability-fraction" aria-label="81450.6분의 1">
            <span>1</span>
            <i />
            <span>81,450.6</span>
            <small>매주 1등 확률</small>
          </div>
        </aside>
      </main>

      <footer>
        <p>이 서비스는 실제 당첨 번호를 예측하지 않는 교육용 확률 시뮬레이션입니다.</p>
        <a
          href="https://www.dhlottery.co.kr/lt645/intro"
          target="_blank"
          rel="noreferrer"
        >
          동행복권 로또6/45 기준 보기 ↗
        </a>
      </footer>
    </div>
  )
}
