import { DateTime } from 'luxon'
import { ref, readonly, Ref } from 'vue'

export function toDateTime(val?: DateTime | string | number | Date | undefined): DateTime {
  if (val instanceof DateTime) {
    return val
  }
  
  if (val === undefined || val === "") {
    return DateTime.now()
  }

  if (val instanceof Date) {
    return DateTime.fromJSDate(val)
  }

  if (typeof val === 'string') {
    const dt = DateTime.fromISO(val)
    return dt.isValid ? dt : DateTime.now()
  }

  if (typeof val === 'number') {
    const dt = DateTime.fromMillis(val)
    return dt.isValid ? dt : DateTime.now()
  }

  return DateTime.now()
}

export function generateId(length:number = 7): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  const array = new Uint8Array(length)
  crypto.getRandomValues(array)
  return Array.from(array, byte => chars[byte % chars.length]).join('')
}

/** Day the week starts on, Luxon numbering: 1 = Monday … 7 = Sunday */
export type WeekStart = 1 | 2 | 3 | 4 | 5 | 6 | 7

/**
 * Get the grouping key for a given date and mode.
 * Weekly keys use ISO week format ('2025-W28'). With a week start other than
 * Monday, each week is labelled with the ISO week that holds most of its days,
 * so keys stay sortable and default (Monday) keys are unchanged.
 * @param dt DateTime object
 * @param mode 1 = daily, 2 = weekly, 3 = monthly
 * @param weekStart first day of the week, 1 (Mon, default) … 7 (Sun)
 */
export function getDateKey(dt: DateTime = DateTime.now(), mode: 1 | 2 | 3 = 1, weekStart: WeekStart = 1): string {
  if (!dt.isValid) return ""
  // Built from Luxon's numeric getters: same output as toISODate()/toFormat(), much faster
  if (mode === 1) return `${pad4(dt.year)}-${pad2(dt.month)}-${pad2(dt.day)}`   // e.g., '2025-07-09'
  if (mode === 2) {
    const shifted = weekStart === 1 ? dt : dt.plus({ days: (8 - weekStart) % 7 })
    return `${pad4(shifted.weekYear)}-W${pad2(shifted.weekNumber)}`             // e.g., '2025-W28'
  }
  return `${pad4(dt.year)}-${pad2(dt.month)}`                                    // e.g., '2025-07'
}

function pad2(n: number) { return n < 10 ? `0${n}` : `${n}` }
function pad4(n: number) { return n >= 1000 ? `${n}` : `${n}`.padStart(4, '0') }

/** Start of the day/week/month containing `dt`, honouring a custom week start */
export function startOfPeriod(dt: DateTime, mode: 1 | 2 | 3, weekStart: WeekStart = 1): DateTime {
  if (mode === 1) return dt.startOf('day')
  if (mode === 3) return dt.startOf('month')
  return dt.minus({ days: (dt.weekday - weekStart + 7) % 7 }).startOf('day')
}

/** End of the day/week/month containing `dt`, honouring a custom week start */
export function endOfPeriod(dt: DateTime, mode: 1 | 2 | 3, weekStart: WeekStart = 1): DateTime {
  if (mode === 1) return dt.endOf('day')
  if (mode === 3) return dt.endOf('month')
  return startOfPeriod(dt, 2, weekStart).plus({ days: 7 }).minus({ milliseconds: 1 })
}

// --- Current day: one shared ref that changes at local midnight ---
const currentDayKey = ref<string>(DateTime.now().toISODate() ?? '')
let dayTimer: ReturnType<typeof setTimeout> | null = null

function refreshCurrentDay() {
  const key = DateTime.now().toISODate() ?? ''
  if (key !== currentDayKey.value) currentDayKey.value = key
}

function scheduleDayRollover() {
  const now = DateTime.now()
  const msToMidnight = now.plus({ days: 1 }).startOf('day').diff(now).as('milliseconds') + 50
  dayTimer = setTimeout(() => {
    refreshCurrentDay()
    scheduleDayRollover()
  }, Math.min(msToMidnight, 2 ** 31 - 1))
}

/**
 * Reactive ISO date of today ('2026-11-22'). Updates at midnight and when the
 * tab becomes visible again (timers can be late after the computer sleeps).
 * Read it inside a computed to make "today"-based values roll over.
 */
export function useCurrentDay(): Readonly<Ref<string>> {
  if (!dayTimer) {
    scheduleDayRollover()
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', refreshCurrentDay)
  }
  refreshCurrentDay()
  return readonly(currentDayKey)
}

/** @internal for tests: drop the midnight timer so it is rescheduled on the next use */
export function __resetCurrentDayTimer() {
  if (dayTimer) clearTimeout(dayTimer)
  dayTimer = null
}

/**
 * Compute basic stats from an array of entries based on a numeric key
 */
export function computeEntryStats(entries: any[], key: string) {
  const values = entries.map(e => e[key]).filter(v => typeof v === 'number')

  if (values.length === 0) {
    return { min: 0, max: 0, avg: 0, total: 0, count: 0 }
  }

  const total = values.reduce((sum, v) => sum + v, 0)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const avg = total / values.length
  const count = values.length

  return { min, max, avg, total, count }
}

export  function computeReversedRanges<T extends { startDate: string }>(records: T[]): (T & { endDate?: string })[] {
  const sorted = [...records].sort((a, b) => b.startDate.localeCompare(a.startDate))
  return sorted.map((r, i) => ({
    ...r,
    endDate: i === 0 ? undefined : sorted[i - 1].startDate
  }))
}

export function findFromRange<T extends { startDate: string }>(
  ranges: T[],
  key: string
): T | undefined {
  return ranges.find(r => r.startDate <= key)
}
