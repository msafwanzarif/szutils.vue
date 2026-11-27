import { computed, MaybeRefOrGetter, ref, Ref, toValue } from 'vue';
import { Duration, DurationObjectUnits, ToHumanDurationOptions } from 'luxon';
import { useDurationDisplay, DurationDisplayOptions } from '../useDurationDisplay';

/**
 * A Luxon duration you can adjust with set/add/subtract/reset.
 * `initial` may be a ref or getter; adjustments are kept as an offset from it.
 */
export function useDuration(
  initial: MaybeRefOrGetter<DurationObjectUnits> = { hours: 0, minutes: 0, seconds: 0 },
  options: DurationDisplayOptions = {}
) {
  const additionalDurationObject = ref<DurationObjectUnits>({ hours: 0, minutes: 0, seconds: 0 });
  const additionalDuration = computed(() => Duration.fromObject(additionalDurationObject.value));
  const luxon = computed(() => Duration.fromObject(toValue(initial)).plus(additionalDuration.value));
  const useWeek: Ref<boolean> = ref(options.useWeek ?? false)
  const displayOptions = computed(() => ({ ...options, useWeek: useWeek.value }))
  const durationDisplay = useDurationDisplay(luxon, displayOptions);

  function set(newDur: DurationObjectUnits) {
    additionalDurationObject.value = Duration.fromObject({ seconds: 0 }).minus(toValue(initial)).plus(newDur).toObject();
  }

  function add(newDur: DurationObjectUnits) {
    additionalDurationObject.value = additionalDuration.value.plus(newDur).toObject();
  }

  function subtract(newDur: DurationObjectUnits) {
    additionalDurationObject.value = additionalDuration.value.minus(newDur).toObject();
  }

  /** Back to zero */
  function reset() {
    additionalDurationObject.value = Duration.fromObject({ seconds: 0 }).minus(toValue(initial)).toObject();
  }

  function toFormat(fmt: string) {
    return luxon.value.toFormat(fmt)
  }

  function toHuman(opts?: ToHumanDurationOptions) {
    return luxon.value.toHuman(opts)
  }

  function toggleWeek(value?: boolean) {
    useWeek.value = value === undefined ? !useWeek.value : value
    return useWeek.value
  }

  return {
    luxon,
    ...durationDisplay,
    toFormat, toHuman,
    set, add, subtract, reset, toggleWeek
  };
}

export function useDurationFromMilliseconds(milliseconds: MaybeRefOrGetter<number>, options?: DurationDisplayOptions) {
  return useDuration(() => ({ milliseconds: toValue(milliseconds) }), options);
}
export function useDurationFromSeconds(seconds: MaybeRefOrGetter<number>, options?: DurationDisplayOptions) {
  return useDuration(() => ({ seconds: toValue(seconds) }), options);
}
export function useDurationFromMinutes(minutes: MaybeRefOrGetter<number>, options?: DurationDisplayOptions) {
  return useDuration(() => ({ minutes: toValue(minutes) }), options);
}
export function useDurationFromHours(hours: MaybeRefOrGetter<number>, options?: DurationDisplayOptions) {
  return useDuration(() => ({ hours: toValue(hours) }), options);
}
export function useDurationFromDays(days: MaybeRefOrGetter<number>, options?: DurationDisplayOptions) {
  return useDuration(() => ({ days: toValue(days) }), options);
}
