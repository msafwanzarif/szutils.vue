import { defineComponent, PropType, computed, MaybeRefOrGetter } from 'vue'
import { Duration } from 'luxon'
import {
  useDurationDisplay,
  useDurationDisplayFromMilliseconds,
  useDurationDisplayFromSeconds,
  useDurationDisplayFromMinutes,
  useDurationDisplayFromHours,
  useDurationDisplayFromDays,
  useDurationDisplayFromWeeks,
  DurationDisplayOptions,
} from './index'

export type { DurationDisplayOptions } from './index'

type DurationDisplayState = ReturnType<typeof useDurationDisplay>

export interface DurationDisplaySlotProps {
  normalized: Duration
  isNegative: boolean
  years: number
  months: number
  weeks: number
  days: number
  hours: number
  minutes: number
  seconds: number
  milliseconds: number
  display: DurationDisplayState['display']['value']
  asMilliseconds: number
  asSeconds: number
  asMinutes: number
  asHours: number
  asDays: number
  asWeeks: number
  asMonths: number
  asYears: number
  formatted: string
  formattedToMilli: string
  humanLike: string
  bahasa: string
  localized: string
}

// Unwrap the composable's refs into plain slot props
function createSlotProps(d: DurationDisplayState): DurationDisplaySlotProps {
  return {
    normalized: d.normalized.value,
    isNegative: d.isNegative.value,
    years: d.years.value,
    months: d.months.value,
    weeks: d.weeks.value,
    days: d.days.value,
    hours: d.hours.value,
    minutes: d.minutes.value,
    seconds: d.seconds.value,
    milliseconds: d.milliseconds.value,
    display: d.display.value,
    asMilliseconds: d.asMilliseconds.value,
    asSeconds: d.asSeconds.value,
    asMinutes: d.asMinutes.value,
    asHours: d.asHours.value,
    asDays: d.asDays.value,
    asWeeks: d.asWeeks.value,
    asMonths: d.asMonths.value,
    asYears: d.asYears.value,
    formatted: d.formatted.value,
    formattedToMilli: d.formattedToMilli.value,
    humanLike: d.humanLike.value,
    bahasa: d.bahasa.value,
    localized: d.localized.value,
  }
}

const optionsProp = {
  type: Object as PropType<DurationDisplayOptions>,
  default: () => ({ useWeek: false }),
}

/** Builds a renderless component that feeds one numeric prop into a display composable */
function numericDurationComponent<P extends string>(
  name: string,
  prop: P,
  composable: (value: MaybeRefOrGetter<number>, options: MaybeRefOrGetter<DurationDisplayOptions>) => DurationDisplayState
) {
  return defineComponent({
    name,
    props: {
      [prop]: { type: Number, required: true },
      options: optionsProp,
    } as unknown as { [K in P]: { type: NumberConstructor; required: true } } & { options: typeof optionsProp },
    setup(rawProps, { slots }) {
      // P is generic here, so read props loosely; the public prop types above stay exact
      const props = rawProps as unknown as Record<string, any>
      const state = composable(
        computed(() => props[prop] as number),
        computed(() => props.options as DurationDisplayOptions)
      )
      const slotProps = computed(() => createSlotProps(state))
      return () => slots.default?.(slotProps.value)
    },
  })
}

/**
 * Renderless component for displaying a Luxon Duration
 *
 * @example
 * ```vue
 * <DurationDisplay :duration="myDuration" :options="{ useWeek: true }">
 *   <template #default="{ display, formatted, humanLike }">
 *     <p>Timer: {{ formatted }}</p>
 *     <p>Human readable: {{ humanLike }}</p>
 *     <p>Hours: {{ display.hours }}</p>
 *   </template>
 * </DurationDisplay>
 * ```
 */
export const DurationDisplay = defineComponent({
  name: 'DurationDisplay',
  props: {
    /** Luxon Duration object to display */
    duration: {
      type: Object as PropType<Duration>,
      default: () => Duration.fromMillis(0),
    },
    /** Display options */
    options: optionsProp,
  },
  setup(props, { slots }) {
    const state = useDurationDisplay(
      computed(() => props.duration),
      computed(() => props.options)
    )
    const slotProps = computed(() => createSlotProps(state))
    return () => slots.default?.(slotProps.value)
  },
})

/**
 * Renderless component for displaying a duration given in milliseconds
 *
 * @example
 * ```vue
 * <DurationDisplayFromMilliseconds :milliseconds="5000">
 *   <template #default="{ humanLike }"><span>{{ humanLike }}</span></template>
 * </DurationDisplayFromMilliseconds>
 * ```
 */
export const DurationDisplayFromMilliseconds = numericDurationComponent('DurationDisplayFromMilliseconds', 'milliseconds', useDurationDisplayFromMilliseconds)
/** Renderless component for displaying a duration given in seconds */
export const DurationDisplayFromSeconds = numericDurationComponent('DurationDisplayFromSeconds', 'seconds', useDurationDisplayFromSeconds)
/** Renderless component for displaying a duration given in minutes */
export const DurationDisplayFromMinutes = numericDurationComponent('DurationDisplayFromMinutes', 'minutes', useDurationDisplayFromMinutes)
/** Renderless component for displaying a duration given in hours */
export const DurationDisplayFromHours = numericDurationComponent('DurationDisplayFromHours', 'hours', useDurationDisplayFromHours)
/** Renderless component for displaying a duration given in days */
export const DurationDisplayFromDays = numericDurationComponent('DurationDisplayFromDays', 'days', useDurationDisplayFromDays)
/** Renderless component for displaying a duration given in weeks */
export const DurationDisplayFromWeeks = numericDurationComponent('DurationDisplayFromWeeks', 'weeks', useDurationDisplayFromWeeks)

// Export all components as default for convenience
export default {
  DurationDisplay,
  DurationDisplayFromMilliseconds,
  DurationDisplayFromSeconds,
  DurationDisplayFromMinutes,
  DurationDisplayFromHours,
  DurationDisplayFromDays,
  DurationDisplayFromWeeks,
}
