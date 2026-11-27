import { describe, it, expect, vi, afterEach } from 'vitest'
import { DateTime } from 'luxon'
import { useTimeTracker } from '../src/composables/useTimeTracker'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useTimeTracker live timer (bug #1)', () => {
  it('records a session with real start/end timestamps', () => {
    vi.useFakeTimers()
    const start = new Date('2026-03-15T10:00:00Z').getTime()
    vi.setSystemTime(start)

    const tracker = useTimeTracker('t1')
    tracker.run('focus')
    expect(tracker.startedAt.value).toBe(start)

    vi.setSystemTime(start + 90_000)
    const id = tracker.stop()

    expect(typeof id).toBe('string')
    expect(tracker.entries.value).toHaveLength(1)
    const entry = tracker.computedEntries.value[0]
    expect(entry.start.toMillis()).toBe(start)
    expect(entry.end.toMillis()).toBe(start + 90_000)
    expect(entry.totalSeconds).toBe(90)
    expect(entry.note).toBe('focus')
  })
})

describe('useTimeTracker', () => {
  it('round-trips through toJSON/loadFromJSON with metadata', () => {
    const a = useTimeTracker('log', 'Work')
    a.addTags('deep')
    a.setMeta('project', 'szutils')
    a.recordTime('2026-11-20T09:00:00', '2026-11-20T10:30:00', 'morning')

    const json = JSON.parse(JSON.stringify(a.toJSON()))
    expect(typeof json.entries[0].start).toBe('number')

    const b = useTimeTracker()
    b.loadFromJSON(json)
    expect(b.id.value).toBe('log')
    expect(b.label.value).toBe('Work')
    expect(b.tags.value).toEqual(['deep'])
    expect(b.getMeta('project')).toBe('szutils')
    expect(b.computedEntries.value[0].totalSeconds).toBe(5400)
    expect(b.computedEntries.value[0].note).toBe('morning')
  })

  it('computes current and best streaks', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 22, 12))
    const t = useTimeTracker()
    // best run: Nov 10-12 (3 days); current run: Nov 20-21 (alive since yesterday)
    for (const d of ['2026-11-10', '2026-11-11', '2026-11-12', '2026-11-20', '2026-11-21']) {
      t.record(`${d}T08:00:00`, { minutes: 30 })
    }
    expect(t.bestStreak.value).toBe(3)
    expect(t.currentStreak.value).toBe(2)
  })

  it('rejects entries that end before they start', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const t = useTimeTracker()
    expect(t.recordTime('2026-11-20T10:00:00', '2026-11-20T09:00:00')).toBeNull()
    expect(t.entries.value).toHaveLength(0)

    const id = t.recordTime('2026-11-20T09:00:00', '2026-11-20T10:00:00')!
    expect(t.updateEntry(id, { end: '2026-11-20T08:00:00' })).toBe(false)
    expect(t.computedEntries.value[0].totalSeconds).toBe(3600)
  })

  it('uses the shared stats helper and a reactive id', () => {
    const t = useTimeTracker('x')
    t.record('2026-11-20T08:00:00', { minutes: 10 })
    t.record('2026-11-20T09:00:00', { minutes: 20 })
    t.record('2026-11-21T09:00:00', { minutes: 60 })
    expect(t.dailyStats.value).toEqual({ min: 1800, max: 3600, avg: 2700, total: 5400, count: 2 })
    expect(t.allTimeStats.value.count).toBe(3)
    t.id.value = 'renamed'
    expect(t.toJSON().id).toBe('renamed')
  })

  it('groups weeks with a custom week start', () => {
    const t = useTimeTracker('w', 'w', { weekStart: 7 })
    t.record(DateTime.fromISO('2026-11-22T08:00:00'), { minutes: 5 }) // Sunday
    expect(Object.keys(t.groupedByWeek.value)).toEqual(['2026-W48'])
  })
})
