import { describe, it, expect, vi, afterEach } from 'vitest'
import { computed } from 'vue'
import { DateTime } from 'luxon'
import { useMetas } from '../src/composables/useMetas'
import { getDateKey, startOfPeriod, endOfPeriod, useCurrentDay, __resetCurrentDayTimer } from '../src/utility'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useMetas', () => {
  it('fromJSON loads empty label/note', () => {
    const m = useMetas({ label: 'old' })
    m.metaFunctions.setNote('old note')
    m.metaFunctions.fromJSON({ label: '', note: '' })
    expect(m.label.value).toBe('')
    expect(m.note.value).toBe('')
  })

  it('removeMeta deletes a custom key', () => {
    const m = useMetas()
    m.metaFunctions.setMetas({ a: 1, b: 2 })
    m.metaFunctions.removeMeta('a')
    expect(m.meta.value.a).toBeUndefined()
    expect(m.meta.value.b).toBe(2)
  })

  it('setMeta/setMetas ignore built-in keys', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const m = useMetas({ id: 'keep', label: 'keep' })
    m.metaFunctions.setMeta('id', 'nope')
    m.metaFunctions.setMetas({ label: 'nope', extra: true })
    expect(m.id.value).toBe('keep')
    expect(m.label.value).toBe('keep')
    expect(m.meta.value.extra).toBe(true)
    expect(Object.keys(m.metaFunctions.toJSON()).filter(k => k === 'id')).toHaveLength(1)
    expect(warn).toHaveBeenCalledTimes(2)
  })
})

describe('week start', () => {
  // 2026-11-22 is a Sunday
  const sunday = DateTime.fromISO('2026-11-22')
  const saturday = DateTime.fromISO('2026-11-21')

  it('Monday start keeps ISO keys', () => {
    expect(getDateKey(sunday, 2)).toBe('2026-W47')
    expect(getDateKey(saturday, 2)).toBe('2026-W47')
  })

  it('Sunday start moves Sunday into the next week', () => {
    expect(getDateKey(sunday, 2, 7)).toBe('2026-W48')
    expect(getDateKey(saturday, 2, 7)).toBe('2026-W47')
    expect(startOfPeriod(saturday, 2, 7).toISODate()).toBe('2026-11-15')
    expect(endOfPeriod(saturday, 2, 7).toISODate()).toBe('2026-11-21')
    expect(startOfPeriod(sunday, 2, 7).toISODate()).toBe('2026-11-22')
  })
})

describe('useCurrentDay', () => {
  it('rolls over at midnight', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 22, 23, 59, 0))
    __resetCurrentDayTimer()
    const day = useCurrentDay()
    const label = computed(() => `today is ${day.value}`)
    expect(label.value).toBe('today is 2026-11-22')

    vi.advanceTimersByTime(2 * 60 * 1000)
    expect(label.value).toBe('today is 2026-11-23')
  })
})
