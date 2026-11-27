import { ref, computed, Ref, ComputedRef, MaybeRefOrGetter, toValue } from 'vue';
import { Duration } from 'luxon';
import { useDurationDisplayFromMilliseconds } from '../useDurationDisplay';
import { useTimeTickShared } from '../useTimeTickShared';

export interface UseTimerOptions {
  autoStart?: boolean
  autoReset?: boolean
  refId?: string
  onInterval?: (startedAt: number, endedAt: number, refId?: string) => void
  onStop?: (startedAt: number, endedAt: number, breakRecords: number[][], refId?: string) => void
  /** Countdown target in milliseconds. Enables `remaining`, `isComplete` and `onComplete`. */
  target?: MaybeRefOrGetter<number | undefined>
  /** Called once when elapsed time reaches `target` */
  onComplete?: (refId?: string) => void
  /** Stop the timer when the target is reached (default true) */
  stopOnComplete?: boolean
}

export function useTimer(options?: UseTimerOptions) {
  const onTick = (deltaMs: number, now: number, length: number) => {
    if (isPaused.value) return stopTicking()
    elapsed.value += deltaMs
    lastTick.value = now
    timerLength.value = length
    checkComplete()
  }

  const onStopTick = (length: number) => {
    timerLength.value = length
  }

  const timerLength = ref(0)

  const { run, stop: stopTicking, isRunning: isTicking } = useTimeTickShared({ onTick, onStop: onStopTick })

  const startedAt = ref(0)
  let currentStart = 0
  const endedAt = ref(0)
  let currentEnd = 0
  const tickFrom = ref(0)
  const lastTick = ref(0)
  const isPaused = ref(false)
  const pausedAt: Ref<number[]> = ref([])
  const resumedAt: Ref<number[]> = ref([])
  const pausedRecords: ComputedRef<number[][]> = computed(() =>
    pausedAt.value.map((p, i) => [p, resumedAt.value[i]])
  )
  const elapsed = ref(0)
  const completed = ref(false)

  const isRunning = computed(() => startedAt.value > 0 && isTicking.value);
  const hasStopped = computed(() => endedAt.value > 0);
  const notStarted = computed(() => startedAt.value <= 0);

  // --- countdown ---
  const target = computed(() => toValue(options?.target))
  const remaining = computed(() => target.value === undefined ? 0 : Math.max(0, target.value - elapsed.value))
  const isComplete = computed(() => target.value !== undefined && elapsed.value >= target.value)

  function checkComplete() {
    if (completed.value || !isComplete.value) return
    completed.value = true
    options?.onComplete?.(options.refId)
    if (options?.stopOnComplete ?? true) stop()
  }

  function start() {
    if (!notStarted.value) return
    tickFrom.value = performance.timeOrigin
    currentStart = tickFrom.value + performance.now()
    startedAt.value = currentStart
    run()
  }

  function pause() {
    if (notStarted.value || hasStopped.value || isPaused.value) return
    stopTicking()
    isPaused.value = true
    currentEnd = tickFrom.value + performance.now()
    options?.onInterval?.(currentStart, currentEnd, options.refId)
    pausedAt.value.push(currentEnd)
  }

  function resume() {
    if (!isPaused.value || hasStopped.value) return
    isPaused.value = false
    currentStart = tickFrom.value + performance.now()
    currentEnd = 0
    resumedAt.value.push(currentStart)
    run()
  }

  function reset() {
    stopTicking()
    endedAt.value = 0
    startedAt.value = 0
    currentEnd = 0
    currentStart = 0
    tickFrom.value = 0
    lastTick.value = 0
    isPaused.value = false
    elapsed.value = 0
    completed.value = false
    pausedAt.value = []
    resumedAt.value = []
  }

  function stop() {
    if (notStarted.value || hasStopped.value) return
    stopTicking()
    const now = performance.now()
    lastTick.value = now
    currentEnd = tickFrom.value + now
    endedAt.value = currentEnd
    if (isPaused.value) {
      resumedAt.value.push(currentEnd)
      isPaused.value = false
    }
    else options?.onInterval?.(currentStart, currentEnd, options.refId)
    options?.onStop?.(startedAt.value, endedAt.value, pausedRecords.value, options.refId)
    if (options?.autoReset) return reset()
  }

  const durationDisplay = useDurationDisplayFromMilliseconds(elapsed)
  const luxon = computed(() => Duration.fromMillis(elapsed.value))
  const display = durationDisplay.display
  const remainingDisplay = useDurationDisplayFromMilliseconds(remaining).display

  function toJSON() {
    return {
      startedAt: startedAt.value,
      endedAt: endedAt.value,
      tickFrom: tickFrom.value,
      lastTick: lastTick.value,
      isPaused: isPaused.value,
      elapsed: elapsed.value,
      pausedAt: [...pausedAt.value],
      resumedAt: [...resumedAt.value],
      currentEnd,
      currentStart
    }
  }

  function loadFromJSON(json: ReturnType<typeof toJSON>) {
    reset()
    tickFrom.value = performance.timeOrigin
    startedAt.value = json.startedAt
    endedAt.value = json.endedAt
    isPaused.value = json.isPaused
    elapsed.value = json.elapsed
    pausedAt.value = [...(json.pausedAt ?? [])]
    resumedAt.value = [...(json.resumedAt ?? [])]
    currentEnd = json.currentEnd
    currentStart = json.currentStart
    // don't fire onComplete again for a target that was already reached
    completed.value = isComplete.value
    if (startedAt.value > 0 && endedAt.value <= 0 && !isPaused.value) {
      const now = tickFrom.value + performance.now()
      elapsed.value += now - (json.tickFrom + json.lastTick)
      run()
      checkComplete()
    }
  }

  // If autoStart is true, start timer on creation
  if (options?.autoStart) {
    start()
  }

  return {
    timerLength,
    start,
    pause,
    resume,
    stop,
    reset,
    elapsed,
    pausedRecords,
    hasStopped,
    /** @deprecated misspelled; use `hasStopped` */
    hasStoped: hasStopped,
    notStarted,
    isRunning,
    isPaused,
    toJSON,
    loadFromJSON,
    luxon,
    display,
    startedAt,
    endedAt,
    // countdown
    remaining,
    remainingDisplay,
    isComplete,
  };
}
