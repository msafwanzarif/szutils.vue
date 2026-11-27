import { describe, it, expect } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import { Duration } from 'luxon'
import { useDuration, useDurationFromSeconds } from '../src/composables/useDuration'
import { useDurationDisplay, useDurationDisplayFromMilliseconds } from '../src/composables/useDurationDisplay'
import { DurationDisplayFromSeconds } from '../src/composables/useDurationDisplay/component'

const DAY = 86_400_000

describe('useDuration', () => {
  it('accepts useWeek: true and shows weeks', () => {
    const d = useDuration({ days: 9 }, { useWeek: true })
    expect(d.weeks.value).toBe(1)
    expect(d.days.value).toBe(2)
    expect(d.formatted.value).toBe('1w 2d 00:00:00')
  })

  it('From* helpers follow their input', () => {
    const seconds = ref(30)
    const d = useDurationFromSeconds(seconds)
    expect(d.formatted.value).toBe('00:00:30')
    seconds.value = 90
    expect(d.formatted.value).toBe('00:01:30')
  })

  it('shows negative durations with a leading minus', () => {
    const d = useDuration({ minutes: 1 })
    d.subtract({ minutes: 3, seconds: 30 })
    expect(d.isNegative.value).toBe(true)
    expect(d.formatted.value).toBe('-00:02:30')
    expect(d.humanLike.value).toBe('-2 minutes, 30 seconds')
    expect(d.display.value.minutes).toBe('02')
  })

  it('set/add/reset', () => {
    const d = useDuration({ minutes: 1 })
    d.add({ seconds: 90 })
    expect(d.formatted.value).toBe('00:02:30')
    d.set({ hours: 1 })
    expect(d.formatted.value).toBe('01:00:00')
    d.reset()
    expect(d.asMilliseconds.value).toBe(0)
  })
})

describe('useDurationDisplay', () => {
  it('returns weeks, months and years when enabled', () => {
    const ms = 400 * DAY
    const all = useDurationDisplayFromMilliseconds(ms, { useWeek: true, useMonth: true, useYear: true })
    expect(all.years.value).toBe(1)
    expect(all.months.value).toBe(1)
    expect(all.weeks.value).toBe(0)
    expect(all.days.value).toBe(5)
    expect(all.formatted.value).toBe('1y 1mo 0w 5d 00:00:00')

    const daysOnly = useDurationDisplayFromMilliseconds(ms)
    expect(daysOnly.days.value).toBe(400)
    expect(daysOnly.display.value.weeks).toBe('0')
  })

  it('localizes with Intl', () => {
    const d = useDurationDisplay(Duration.fromObject({ hours: 2, minutes: 5 }), { locale: 'fr' })
    // Intl uses a no-break space in French
    expect(d.localized.value.replace(/\s/g, ' ')).toBe('2 heures, 5 minutes')
    expect(d.toLocaleHuman('en')).toBe('2 hours, 5 minutes')
    expect(d.bahasa.value).toBe('2 jam, 5 minit')
  })

  it('zero is "0"', () => {
    const d = useDurationDisplayFromMilliseconds(0)
    expect(d.humanLike.value).toBe('0')
    expect(d.formatted.value).toBe('00:00:00')
  })
})

describe('renderless components (factory)', () => {
  it('passes slot props including weeks and localized, and reacts to prop changes', async () => {
    const seconds = ref(8 * 86400)
    let last: any
    const el = document.createElement('div')
    createApp({
      render: () => h(DurationDisplayFromSeconds, { seconds: seconds.value, options: { useWeek: true } }, {
        default: (props: any) => { last = props; return h('span', props.formatted) },
      }),
    }).mount(el)

    expect(last.weeks).toBe(1)
    expect(last.days).toBe(1)
    expect(el.textContent).toBe('1w 1d 00:00:00')
    expect(typeof last.localized).toBe('string')

    seconds.value = 60
    await nextTick()
    expect(el.textContent).toBe('00:01:00')
  })
})
