import { computed, ComputedRef, MaybeRefOrGetter, toValue } from 'vue';
import { Duration, DurationUnit } from 'luxon';

export interface DurationDisplayOptions {
  /** Show weeks as their own unit (otherwise they're counted as days) */
  useWeek?: boolean
  /** Show months (approximate: a month is 30 days) */
  useMonth?: boolean
  /** Show years (approximate: a year is 365 days) */
  useYear?: boolean
  /** Locale for `localized`, e.g. 'en', 'ms', 'fr'. Defaults to 'en'. */
  locale?: string
}

type Unit = 'years' | 'months' | 'weeks' | 'days' | 'hours' | 'minutes' | 'seconds' | 'milliseconds'

const DAY_MS = 86_400_000
/** Fixed unit sizes for display: a month is 30 days, a year 365 days */
const UNIT_MS: Record<Unit, number> = {
  years: 365 * DAY_MS, months: 30 * DAY_MS, weeks: 7 * DAY_MS, days: DAY_MS,
  hours: 3_600_000, minutes: 60_000, seconds: 1_000, milliseconds: 1,
}

const ENGLISH: Record<Unit, string> = {
  years: 'year', months: 'month', weeks: 'week', days: 'day',
  hours: 'hour', minutes: 'minute', seconds: 'second', milliseconds: 'millisecond',
}
const BAHASA: Record<Unit, string> = {
  years: 'tahun', months: 'bulan', weeks: 'minggu', days: 'hari',
  hours: 'jam', minutes: 'minit', seconds: 'saat', milliseconds: 'milisaat',
}

export function useDurationDisplay(
  luxon: MaybeRefOrGetter<Duration> = Duration.fromMillis(0),
  options: MaybeRefOrGetter<DurationDisplayOptions> = {}
) {
  const opts = computed(() => toValue(options) ?? {})

  const asMilliseconds = computed(() => toValue(luxon).as('milliseconds'));
  const asSeconds = computed(() => toValue(luxon).as('seconds'));
  const asMinutes = computed(() => toValue(luxon).as('minutes'));
  const asHours = computed(() => toValue(luxon).as('hours'));
  const asDays = computed(() => toValue(luxon).as('days'));
  const asWeeks = computed(() => toValue(luxon).as('weeks'));
  const asMonths = computed(() => toValue(luxon).as('months'));
  const asYears = computed(() => toValue(luxon).as('years'));

  /** true when the duration is below zero; the unit values below are then the magnitude */
  const isNegative = computed(() => asMilliseconds.value < 0)
  const sign = computed(() => (isNegative.value ? '-' : ''))

  // Work on the magnitude so mixed-sign or negative durations display sanely
  const absMs = computed(() => Math.abs(asMilliseconds.value))

  const unitTracked: ComputedRef<Unit[]> = computed(() => {
    const abs = absMs.value
    const units: Unit[] = ['seconds']
    if (abs < UNIT_MS.minutes) return units
    units.unshift('minutes')
    if (abs < UNIT_MS.hours) return units
    units.unshift('hours')
    if (abs < UNIT_MS.days) return units
    units.unshift('days')
    if (opts.value.useWeek && abs >= UNIT_MS.weeks) units.unshift('weeks')
    if (opts.value.useMonth && abs >= UNIT_MS.months) units.unshift('months')
    if (opts.value.useYear && abs >= UNIT_MS.years) units.unshift('years')
    return units
  })

  // Split into the displayed units with fixed unit sizes. (Luxon's shiftTo mixes
  // 30-day months with 4-week months, so years/months/weeks came out inconsistent.)
  const normalized = computed(() => {
    let rest = absMs.value
    const obj: Partial<Record<Unit, number>> = {}
    for (const unit of unitTracked.value) {
      obj[unit] = Math.floor(rest / UNIT_MS[unit])
      rest -= obj[unit]! * UNIT_MS[unit]
    }
    obj.milliseconds = rest
    return Duration.fromObject(obj)
  });

  const years = computed(() => normalized.value.years);
  const months = computed(() => normalized.value.months);
  const weeks = computed(() => normalized.value.weeks);
  const days = computed(() => normalized.value.days);
  const hours = computed(() => normalized.value.hours);
  const minutes = computed(() => normalized.value.minutes);
  const seconds = computed(() => normalized.value.seconds);
  const milliseconds = computed(() => normalized.value.milliseconds);

  function timerFormat(withMilli: boolean) {
    const units = unitTracked.value
    const parts: string[] = []
    if (units.includes('years')) parts.push("y'y'")
    if (units.includes('months')) parts.push("M'mo'")
    if (units.includes('weeks')) parts.push("w'w'")
    if (units.includes('days')) parts.push("d'd'")
    parts.push(withMilli ? 'hh:mm:ss:SSS' : 'hh:mm:ss')
    return sign.value + normalized.value.toFormat(parts.join(' '))
  }

  const formatted = computed(() => timerFormat(false));
  const formattedToMilli = computed(() => timerFormat(true));

  /** Non-zero units, largest first; milliseconds are folded into seconds */
  const parts = computed(() => {
    const n = normalized.value
    return unitTracked.value
      .map(unit => {
        const value = unit === 'seconds' ? n.seconds + n.milliseconds / 1000 : n.get(unit as DurationUnit)
        return [unit, value] as const
      })
      .filter(([, value]) => value > 0)
  })

  const humanLike = computed(() => {
    if (!parts.value.length) return '0'
    return sign.value + parts.value
      .map(([unit, value]) => `${value} ${value > 1 ? unit : ENGLISH[unit]}`)
      .join(', ')
  });

  const bahasa = computed(() => {
    if (!parts.value.length) return '0'
    return sign.value + parts.value
      .map(([unit, value]) => `${value} ${BAHASA[unit]}`)
      .join(', ')
  });

  /** Human-readable text in `options.locale`, using Luxon/Intl */
  const localized = computed(() => toLocaleHuman(opts.value.locale ?? 'en'))

  function toLocaleHuman(locale: string) {
    if (!parts.value.length) return '0'
    const obj = Object.fromEntries(parts.value)
    return sign.value + Duration.fromObject(obj).reconfigure({ locale }).toHuman({ unitDisplay: 'long' })
  }

  const display = computed(() => {
    return {
      years: years.value.toString(),
      months: months.value.toString(),
      weeks: weeks.value.toString(),
      days: days.value.toString(),
      hours: hours.value.toString().padStart(2, "0"),
      minutes: minutes.value.toString().padStart(2, "0"),
      seconds: Math.floor(seconds.value).toString().padStart(2, "0"),
      milliseconds: Math.floor(milliseconds.value).toString().padStart(3, "0"),
      sign: sign.value,
      timer: formatted.value,
      timerMilli: formattedToMilli.value,
      normal: humanLike.value,
      bahasa: bahasa.value,
      localized: localized.value,
    }
  })

  return {
    normalized,
    isNegative,
    years, months, weeks, days, hours, minutes, seconds, milliseconds,
    display,
    asMilliseconds, asSeconds, asMinutes, asHours, asDays, asWeeks, asMonths, asYears,
    formatted, formattedToMilli, humanLike, bahasa, localized,
    toLocaleHuman
  };
}

export function useDurationDisplayFromMilliseconds(milliseconds: MaybeRefOrGetter<number>, options: MaybeRefOrGetter<DurationDisplayOptions> = {}) {
  return useDurationDisplay(computed(() => Duration.fromMillis(toValue(milliseconds))), options)
}

export function useDurationDisplayFromSeconds(seconds: MaybeRefOrGetter<number>, options: MaybeRefOrGetter<DurationDisplayOptions> = {}) {
  return useDurationDisplay(computed(() => Duration.fromObject({ seconds: toValue(seconds) })), options)
}

export function useDurationDisplayFromMinutes(minutes: MaybeRefOrGetter<number>, options: MaybeRefOrGetter<DurationDisplayOptions> = {}) {
  return useDurationDisplay(computed(() => Duration.fromObject({ minutes: toValue(minutes) })), options)
}

export function useDurationDisplayFromHours(hours: MaybeRefOrGetter<number>, options: MaybeRefOrGetter<DurationDisplayOptions> = {}) {
  return useDurationDisplay(computed(() => Duration.fromObject({ hours: toValue(hours) })), options)
}

export function useDurationDisplayFromDays(days: MaybeRefOrGetter<number>, options: MaybeRefOrGetter<DurationDisplayOptions> = {}) {
  return useDurationDisplay(computed(() => Duration.fromObject({ days: toValue(days) })), options)
}

export function useDurationDisplayFromWeeks(weeks: MaybeRefOrGetter<number>, options: MaybeRefOrGetter<DurationDisplayOptions> = {}) {
  return useDurationDisplay(computed(() => Duration.fromObject({ weeks: toValue(weeks) })), options)
}
