import { computed, ref, markRaw } from 'vue'
import { DateTime, Duration, DurationObjectUnits } from 'luxon'
import { toDateTime, generateId, getDateKey, computeEntryStats, useCurrentDay, WeekStart } from '../../utility'
import { useMetas } from '../useMetas'
import { TrackerEntryComputed, TrackerEntryRaw, TrackerGroup, StatsSummary, TimeTrackerJSON, TimeTrackerOptions } from './types'
import { useTimeTickShared } from '../useTimeTickShared'

type DateInput = DateTime | string | number | Date

export function useTimeTracker(initialId?: string, initialLabel?: string, options: TimeTrackerOptions = {}) {
  const weekStart: WeekStart = options.weekStart ?? 1
  const entries = ref<TrackerEntryRaw[]>([])
  const currentDay = useCurrentDay()

  const { id, label, note, tags, metaFunctions, meta } = useMetas({
    id: initialId,
    label: initialLabel
  })

  /** Adds an entry; returns its id, or null (with a warning) if it ends before it starts */
  function addEntry(start: DateTime, end: DateTime, entryNote?: string): string | null {
    if (end < start) {
      console.warn('useTimeTracker: entry ignored because it ends before it starts', { start: start.toISO(), end: end.toISO() })
      return null
    }
    const entryId = generateId()
    // Luxon objects don't need to be reactive
    entries.value.push({ id: entryId, start: markRaw(start), end: markRaw(end), note: entryNote })
    return entryId
  }

  function record(startInput: DateInput, durationUnits: DurationObjectUnits, entryNote?: string) {
    const start = toDateTime(startInput)
    return addEntry(start, start.plus(Duration.fromObject(durationUnits)), entryNote)
  }

  function recordDuration(durationUnits: DurationObjectUnits, endInput?: DateInput, entryNote?: string) {
    const end = endInput ? toDateTime(endInput) : DateTime.now()
    return addEntry(end.minus(Duration.fromObject(durationUnits)), end, entryNote)
  }

  function recordTime(startInput: DateInput, endInput: DateInput, entryNote?: string) {
    return addEntry(toDateTime(startInput), toDateTime(endInput), entryNote)
  }

  /** Returns false (with a warning) if the change would make the entry end before it starts */
  function updateEntry(entryId: string, updates: { start?: DateInput; end?: DateInput; note?: string }): boolean {
    const entry = entries.value.find(e => e.id === entryId)
    if (!entry) return false
    const start = updates.start !== undefined ? toDateTime(updates.start) : entry.start
    const end = updates.end !== undefined ? toDateTime(updates.end) : entry.end
    if (end < start) {
      console.warn('useTimeTracker: update ignored because the entry would end before it starts')
      return false
    }
    entry.start = markRaw(start)
    entry.end = markRaw(end)
    if (updates.note !== undefined) entry.note = updates.note
    return true
  }

  function deleteEntry(entryId: string) {
    const index = entries.value.findIndex(e => e.id === entryId)
    if (index !== -1) entries.value.splice(index, 1)
  }

  const computedEntries = computed<TrackerEntryComputed[]>(() => {
    return entries.value.map(({ id, start, end, note }) => {
      const duration = end.diff(start)
      return { id, start, end, note, duration, totalSeconds: duration.as('seconds') }
    })
  })

  const groupedByDay = computed(() => groupEntriesBy(computedEntries.value, e => getDateKey(e.start, 1)))
  const groupedByWeek = computed(() => groupEntriesBy(computedEntries.value, e => getDateKey(e.start, 2, weekStart)))
  const groupedByMonth = computed(() => groupEntriesBy(computedEntries.value, e => getDateKey(e.start, 3)))

  // `today` follows the shared current-day ref, so these roll over at midnight
  const today = computed(() => DateTime.fromISO(currentDay.value))
  const entriesToday = computed(() => groupedByDay.value[getDateKey(today.value, 1)])
  const entriesYesterday = computed(() => groupedByDay.value[getDateKey(today.value.minus({ days: 1 }), 1)])
  const entriesThisWeek = computed(() => groupedByWeek.value[getDateKey(today.value, 2, weekStart)])
  const entriesLastWeek = computed(() => groupedByWeek.value[getDateKey(today.value.minus({ weeks: 1 }), 2, weekStart)])
  const entriesThisMonth = computed(() => groupedByMonth.value[getDateKey(today.value, 3)])
  const entriesLastMonth = computed(() => groupedByMonth.value[getDateKey(today.value.minus({ months: 1 }), 3)])

  const dailyStats = computed<StatsSummary>(() => computeEntryStats(Object.values(groupedByDay.value), 'totalSeconds'))
  const weeklyStats = computed<StatsSummary>(() => computeEntryStats(Object.values(groupedByWeek.value), 'totalSeconds'))
  const monthlyStats = computed<StatsSummary>(() => computeEntryStats(Object.values(groupedByMonth.value), 'totalSeconds'))
  const allTimeStats = computed<StatsSummary>(() => computeEntryStats(computedEntries.value, 'totalSeconds'))

  // --- Streaks: consecutive days with at least one entry ---
  const streaks = computed(() => {
    const days = Object.keys(groupedByDay.value).sort()
    let best = 0
    let run = 0
    let prev: DateTime | null = null
    for (const key of days) {
      const day = DateTime.fromISO(key)
      run = prev && day.diff(prev, 'days').days === 1 ? run + 1 : 1
      if (run > best) best = run
      prev = day
    }
    // the current streak is still alive if its last day is today or yesterday
    const last = days.length ? DateTime.fromISO(days[days.length - 1]) : null
    const gap = last ? today.value.diff(last, 'days').days : Infinity
    return { current: gap <= 1 ? run : 0, best }
  })
  const currentStreak = computed(() => streaks.value.current)
  const bestStreak = computed(() => streaks.value.best)

  // --- Live timer ---
  const currentElapsed = ref(0)
  const startedAt = ref(0)
  const endedAt = ref(0)
  const currentNote = ref("")

  const onTick = (delta: number) => {
    currentElapsed.value += delta
  }

  const { run: runTick, stop: stopTick, isRunning } = useTimeTickShared({ onTick })

  const run = (runNote?: string) => {
    if (isRunning.value) return
    if (runNote) currentNote.value = runNote
    endedAt.value = 0
    currentElapsed.value = 0
    startedAt.value = Date.now()
    runTick()
  }

  /** Stops the live timer and records it; returns the new entry's id */
  const stop = (stopNote?: string) => {
    if (!isRunning.value) return null
    stopTick()
    if (stopNote) currentNote.value = stopNote
    endedAt.value = Date.now()
    const entryId = recordTime(startedAt.value, endedAt.value, currentNote.value)
    resetTimer()
    return entryId
  }

  const resetTimer = () => {
    stopTick()
    currentElapsed.value = 0
    startedAt.value = 0
    endedAt.value = 0
    currentNote.value = ""
  }

  // --- Persistence ---
  function toJSON(): TimeTrackerJSON {
    return {
      ...metaFunctions.toJSON(),
      id: id.value,
      label: label.value,
      note: note.value,
      tags: [...tags.value],
      entries: entries.value.map(e => ({
        id: e.id,
        start: e.start.toMillis(),
        end: e.end.toMillis(),
        note: e.note,
      })),
    }
  }

  function loadFromJSON(data: TimeTrackerJSON) {
    if (!data || typeof data !== 'object') return
    const { entries: rawEntries, ...metaData } = data
    metaFunctions.fromJSON(metaData as Parameters<typeof metaFunctions.fromJSON>[0])
    entries.value = Array.isArray(rawEntries)
      ? rawEntries.map(e => ({
          id: e.id || generateId(),
          start: markRaw(toDateTime(e.start)),
          end: markRaw(toDateTime(e.end)),
          note: e.note,
        }))
      : []
  }

  return {
    /** Reactive tracker id */
    id,
    /** @deprecated plain string snapshot of the id; use `id` */
    trackerId: id.value,
    label,
    entries,
    record,
    recordDuration,
    recordTime,
    updateEntry,
    deleteEntry,
    computedEntries,
    groupedByDay,
    groupedByWeek,
    groupedByMonth,
    entriesToday,
    entriesYesterday,
    entriesThisWeek,
    entriesLastWeek,
    entriesThisMonth,
    entriesLastMonth,
    dailyStats,
    weeklyStats,
    monthlyStats,
    allTimeStats,
    currentStreak,
    bestStreak,
    meta,
    tags,
    note,
    ...metaFunctions,
    toJSON,
    loadFromJSON,
    run,
    stop,
    resetTimer,
    isRunning,
    startedAt,
    currentElapsed,
    currentNote
  }
}

export type UseTimeTracker = ReturnType<typeof useTimeTracker>

// --- Helper ---
function groupEntriesBy(
  entries: TrackerEntryComputed[],
  keyFn: (entry: TrackerEntryComputed) => string
): Record<string, TrackerGroup> {
  const groups: Record<string, TrackerGroup> = {}
  for (const entry of entries) {
    const key = keyFn(entry)
    if (!groups[key]) groups[key] = { date: key, entries: [], totalSeconds: 0 }
    groups[key].entries.push(entry)
    groups[key].totalSeconds += entry.totalSeconds
  }
  return groups
}
