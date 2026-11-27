import { describe, it, expect, vi, afterEach } from 'vitest'
import { createApp, effectScope, nextTick, ref } from 'vue'
import { DateTime } from 'luxon'
import { useHabitTracker } from '../src/composables/useHabitTracker'
import type { UseHabitTracker } from '../src/composables/useHabitTracker/types'
import { __resetCurrentDayTimer } from '../src/utility'

let counter = 0
const uid = () => `habit-${++counter}`

describe('toggleOffDay (bug #6)', () => {
  it('keeps the off-days already in effect when toggling on a new date', () => {
    const t = useHabitTracker(uid(), { skipWatcher: true })
    t.setOffDay('2026-01-01', [6, 7])

    t.toggleOffDay(5, DateTime.fromISO('2026-03-02'))
    expect(t.offDayRecords.value.find(r => r.startDate === '2026-03-02')?.days).toEqual([5, 6, 7])

    t.toggleOffDay(7, DateTime.fromISO('2026-04-01'))
    expect(t.offDayRecords.value.find(r => r.startDate === '2026-04-01')?.days).toEqual([5, 6])
  })
})

describe('updateRep (bug #7)', () => {
  it('accepts reps, the deprecated rep alias, zero, and clearing the note', () => {
    const t = useHabitTracker(uid(), { skipWatcher: true })
    const id = t.recordRep(5, 'first')
    expect(typeof id).toBe('string')

    t.updateRep(id, { rep: 3 })
    expect(t.entries.value[0].reps).toBe(3)

    t.updateRep(id, { reps: 0, note: '' })
    expect(t.entries.value[0].reps).toBe(0)
    expect(t.entries.value[0].note).toBe('')
  })
})

describe('Firebase sync (bug #5)', () => {
  function fakeDoc() {
    return {
      data: ref<any>(null),
      canWrite: ref(true),
      isSet: ref(true),
      saveData: vi.fn(() => Promise.resolve()),
    }
  }

  function mountTracker(firebaseDoc: ReturnType<typeof fakeDoc>) {
    let tracker!: UseHabitTracker
    createApp({
      setup() {
        tracker = useHabitTracker(uid(), { syncWithFirebase: true, firebaseDoc: firebaseDoc as any })
        return () => null
      },
    }).mount(document.createElement('div'))
    return tracker
  }

  it('saves the very first edit of a new tracker', async () => {
    const doc = fakeDoc()
    const t = mountTracker(doc)
    t.recordRep(1)
    await nextTick()
    expect(doc.saveData).toHaveBeenCalledTimes(1)
  })

  it('does not echo a remote load back, but saves the first edit after it', async () => {
    const doc = fakeDoc()
    const t = mountTracker(doc)

    const remote = t.toJSON()
    remote.label = 'from another device'
    remote.minDaily = 7
    remote.currentVersion = 12345
    doc.data.value = remote
    // loadFromJSON awaits two ticks
    for (let i = 0; i < 4; i++) await nextTick()

    expect(t.label.value).toBe('from another device')
    expect(doc.saveData).not.toHaveBeenCalled()

    t.recordRep(2)
    await nextTick()
    expect(doc.saveData).toHaveBeenCalledTimes(1)
    const saved = (doc.saveData.mock.calls[0] as any[])[0]
    expect(saved.minDaily).toBe(7)
    expect(saved.entries).toHaveLength(1)
  })
})

afterEach(() => vi.useRealTimers())

function at(iso: string) {
  vi.useFakeTimers()
  vi.setSystemTime(DateTime.fromISO(iso).toJSDate())
  __resetCurrentDayTimer() // reschedule the shared midnight timer on this fake clock
}

describe('passing and groups', () => {
  it('passes at exactly the minimum, but never with 0 reps', () => {
    at('2026-11-22T12:00:00')
    const t = useHabitTracker(uid(), { skipWatcher: true })
    t.minDaily.value = 2
    t.recordRep(2, undefined, DateTime.fromISO('2026-11-21T09:00:00'))
    expect(t.query.getEntries(1, DateTime.fromISO('2026-11-21')).passed).toBe(true)

    t.minDaily.value = 0
    expect(t.today.value.isPassed).toBe(false)
  })

  it('runs groups up to today, counting missed days but not today', () => {
    at('2026-11-22T12:00:00')
    const t = useHabitTracker(uid(), { skipWatcher: true })
    t.recordRep(1, undefined, DateTime.fromISO('2026-11-18T09:00:00'))
    const keys = t.dailyGroups.value.map(g => g.key)
    expect(keys[0]).toBe('2026-11-18')
    expect(keys[keys.length - 1]).toBe('2026-11-22')
    // 19, 20, 21 missed; 22 (today) still in progress
    expect(t.dailyStats.value.totalMissed).toBe(3)
    expect(t.dailyGroups.value.at(-1)!.missed).toBe(false)
  })

  it("today's unfinished day doesn't reset the streak", () => {
    at('2026-11-22T08:00:00')
    const t = useHabitTracker(uid(), { skipWatcher: true })
    t.recordRep(1, undefined, DateTime.fromISO('2026-11-20T09:00:00'))
    t.recordRep(1, undefined, DateTime.fromISO('2026-11-21T09:00:00'))
    expect(t.today.value.passedStreak).toBe(2)
    expect(t.dailyGroups.value.at(-1)!.passedStreak).toBe(2)
  })

  it('today rolls over at midnight', () => {
    at('2026-11-22T23:59:00')
    const t = useHabitTracker(uid(), { skipWatcher: true })
    t.recordRep(3)
    expect(t.today.value.progress).toBe(3)
    // only the midnight timer moves the day; no other read refreshes it
    vi.advanceTimersByTime(3 * 60 * 1000)
    expect(t.today.value.progress).toBe(0)
    expect(t.entriesYesterday.value.totalReps).toBe(3)
  })
})

describe('breaks and week start', () => {
  it('toggleBreak and removeBreak', () => {
    const t = useHabitTracker(uid(), { skipWatcher: true })
    const d = DateTime.fromISO('2026-11-20')
    expect(t.toggleBreak(1, d)).toBe(true)
    expect(t.check.isBreakDay(d)).toBe(true)
    expect(t.toggleBreak(1, d)).toBe(false)
    t.setBreak(2, d)
    t.removeBreak(2, d)
    expect(t.weekBreaks.value).toEqual([])
  })

  it('uses the week start for weekly keys', () => {
    const t = useHabitTracker(uid(), { skipWatcher: true, weekStart: 7 })
    const id = t.recordRep(1, undefined, DateTime.fromISO('2026-11-22T09:00:00')) // Sunday
    expect(t.computedEntries.value.find(e => e.id === id)!.weekKey).toBe('2026-W48')
  })
})

describe('sync watchers', () => {
  function fakeDoc() {
    return { data: ref<any>(null), canWrite: ref(true), isSet: ref(true), saveData: vi.fn(() => Promise.resolve()) }
  }

  it('the same doc shared by two callers saves once per edit, and stops after both are gone', async () => {
    const id = uid()
    const doc = fakeDoc()
    const s1 = effectScope()
    const s2 = effectScope()
    const t = s1.run(() => useHabitTracker(id, { syncWithFirebase: true, firebaseDoc: doc as any }))!
    s2.run(() => useHabitTracker(id, { syncWithFirebase: true, firebaseDoc: doc as any }))

    t.recordRep(1)
    await nextTick()
    expect(doc.saveData).toHaveBeenCalledTimes(1)

    s1.stop()
    t.recordRep(1)
    await nextTick()
    expect(doc.saveData).toHaveBeenCalledTimes(2) // still watched by s2

    s2.stop()
    t.recordRep(1)
    await nextTick()
    expect(doc.saveData).toHaveBeenCalledTimes(2)
  })

  it('works in a plain effect scope (e.g. a Pinia store), without a component', async () => {
    const doc = fakeDoc()
    const scope = effectScope()
    const t = scope.run(() => useHabitTracker(uid(), { syncWithFirebase: true, firebaseDoc: doc as any }))!
    t.recordRep(1)
    await nextTick()
    expect(doc.saveData).toHaveBeenCalledTimes(1)
    scope.stop()
  })
})
