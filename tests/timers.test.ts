import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { effectScope, EffectScope } from 'vue'
import { useTimer } from '../src/composables/useTimer'
import { useTimeTick } from '../src/composables/useTimeTick'
import { useTimeTickShared, __sharedTimerCount } from '../src/composables/useTimeTickShared'

// Every timer is created in a scope that is stopped after each test, so the
// shared loop never carries over between tests (or fake clocks)
let scope: EffectScope
const s = <T>(fn: () => T): T => scope.run(fn)!

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] })
  scope = effectScope()
})
afterEach(() => {
  scope.stop()
  expect(__sharedTimerCount()).toBe(0)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useTimer', () => {
  it('ignores stop/pause before start and pause/resume after stop', () => {
    const onStop = vi.fn()
    const onInterval = vi.fn()
    const t = s(() => useTimer({ onStop, onInterval }))

    t.stop()
    t.pause()
    expect(onStop).not.toHaveBeenCalled()
    expect(onInterval).not.toHaveBeenCalled()
    expect(t.isPaused.value).toBe(false)

    t.start()
    vi.advanceTimersByTime(100)
    t.stop()
    expect(onStop).toHaveBeenCalledTimes(1)
    expect(onInterval).toHaveBeenCalledTimes(1)

    t.pause()
    t.resume()
    expect(t.isPaused.value).toBe(false)
    expect(onInterval).toHaveBeenCalledTimes(1)
    expect(t.hasStopped.value).toBe(true)
    expect(t.hasStoped.value).toBe(true)
  })

  it('counts elapsed time and updates display', () => {
    const t = s(() => useTimer())
    t.start()
    vi.advanceTimersByTime(2_000)
    expect(t.elapsed.value).toBeGreaterThanOrEqual(1_900)
    expect(t.display.value.timer).toBe('00:00:02')
  })

  it('countdown fires onComplete once and stops', () => {
    const onComplete = vi.fn()
    const t = s(() => useTimer({ target: 1_000, onComplete }))
    t.start()
    expect(t.remaining.value).toBe(1_000)
    vi.advanceTimersByTime(1_500)
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(t.isComplete.value).toBe(true)
    expect(t.remaining.value).toBe(0)
    expect(t.hasStopped.value).toBe(true)
  })

  it('toJSON/loadFromJSON copy arrays', () => {
    const t = s(() => useTimer())
    t.start()
    vi.advanceTimersByTime(50)
    t.pause()
    const json = t.toJSON()
    json.pausedAt.push(999)
    expect(t.toJSON().pausedAt).toHaveLength(1)

    const other = s(() => useTimer())
    const source = t.toJSON()
    other.loadFromJSON(source)
    source.pausedAt.push(123)
    expect(other.toJSON().pausedAt).toHaveLength(1)
  })
})

describe('useTimeTick', () => {
  it('keeps ticking after onTick throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let calls = 0
    const { run, stop, isRunning } = s(() => useTimeTick({ onTick: () => { calls++; throw new Error('boom') } }))
    run()
    vi.advanceTimersByTime(100)
    expect(calls).toBeGreaterThan(2)
    expect(isRunning.value).toBe(true)
    stop()
    expect(isRunning.value).toBe(false)
  })

  it('respects interval', () => {
    let calls = 0
    const { run, stop } = s(() => useTimeTick({ interval: 100, onTick: () => { calls++ } }))
    run()
    vi.advanceTimersByTime(1_000)
    stop()
    expect(calls).toBeGreaterThanOrEqual(8)
    expect(calls).toBeLessThanOrEqual(10)
  })
})

describe('useTimeTickShared', () => {
  it('one throwing timer does not stop the others', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let good = 0
    const bad = s(() => useTimeTickShared({ onTick: () => { throw new Error('boom') } }))
    const ok = s(() => useTimeTickShared({ onTick: () => { good++ } }))
    bad.run()
    ok.run()
    vi.advanceTimersByTime(100)
    expect(good).toBeGreaterThan(2)
  })

  it('run twice is a no-op; onStop only fires when running', () => {
    let ticks = 0
    const onStop = vi.fn()
    const t = s(() => useTimeTickShared({ onTick: () => { ticks++ }, onStop }))
    t.stop()
    expect(onStop).not.toHaveBeenCalled()

    t.run()
    t.run()
    expect(__sharedTimerCount()).toBe(1)
    vi.advanceTimersByTime(160)
    expect(ticks).toBeLessThanOrEqual(11) // once per frame, not twice

    t.stop()
    t.stop()
    expect(onStop).toHaveBeenCalledTimes(1)
    expect(onStop).toHaveBeenCalledWith(0)
  })

  it('stops with its effect scope', () => {
    const inner = effectScope()
    inner.run(() => useTimeTickShared({ onTick: () => {} }).run())
    expect(__sharedTimerCount()).toBe(1)
    inner.stop()
    expect(__sharedTimerCount()).toBe(0)
  })
})
