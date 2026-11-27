import { onScopeDispose, getCurrentScope, ref } from 'vue'

type BatchedTimer = {
  onTick: (deltaMs: number, now: number, length: number) => void
  interval: number
  lastTime: number
}

export interface UseTimeTickSharedOptions {
  /** `deltaMs` is the time since this timer's previous onTick; `length` is how many timers are running */
  onTick: (deltaMs: number, now: number, length: number) => void
  /** Called after the timer stops, with the number of timers still running */
  onStop?: (length: number) => void
  /** Minimum ms between onTick calls. Default 0: every animation frame. */
  interval?: number
}

const timers: BatchedTimer[] = []
let rafId: number | null = null

function loop(now: number) {
  // schedule first so one throwing callback can't stop every timer
  rafId = window.requestAnimationFrame(loop)
  for (const timer of [...timers]) {
    const delta = now - timer.lastTime
    if (delta < timer.interval) continue
    timer.lastTime = now
    try {
      timer.onTick(delta, now, timers.length)
    } catch (err) {
      console.error('useTimeTickShared: onTick threw', err)
    }
  }
}

function startLoop() {
  if (rafId === null) {
    rafId = window.requestAnimationFrame(loop)
  }
}

function stopLoop() {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
}

/** A timer that shares one requestAnimationFrame loop with every other shared timer */
export function useTimeTickShared(opts: UseTimeTickSharedOptions) {
  const timer: BatchedTimer = {
    onTick: opts.onTick,
    interval: opts.interval ?? 0,
    lastTime: 0,
  }
  const isRunning = ref(false)

  function run() {
    if (isRunning.value) return
    isRunning.value = true
    timer.lastTime = performance.now()
    timers.push(timer)
    startLoop()
  }

  function stop() {
    if (!isRunning.value) return
    isRunning.value = false
    const idx = timers.indexOf(timer)
    if (idx !== -1) timers.splice(idx, 1)
    if (timers.length < 1) stopLoop()
    opts.onStop?.(timers.length)
  }

  if (getCurrentScope()) {
    onScopeDispose(stop)
  }

  return { run, stop, isRunning }
}

/** @internal for tests */
export function __sharedTimerCount() {
  return timers.length
}
