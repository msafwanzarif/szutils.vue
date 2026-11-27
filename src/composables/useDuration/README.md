# `useDuration`

An adjustable, reactive Luxon duration for Vue 3. Start from a value, then `set`, `add`, `subtract` or `reset` it; every display value from [`useDurationDisplay`](../useDurationDisplay) updates with it.

This is duration *arithmetic*, not a stopwatch. For a running clock use [`useTimer`](../useTimer).

## Features

- Reactive starting value: pass a plain object, a ref or a getter
- `set`, `add`, `subtract`, `reset` (back to zero)
- All `useDurationDisplay` output: `display`, `formatted`, `humanLike`, `bahasa`, `localized`, unit values and `as*` totals
- Negative results display with a leading minus (`isNegative`)
- `toFormat()` / `toHuman()` passthroughs to Luxon

## Usage

```ts
import { useDuration } from 'szutils.vue'

const duration = useDuration({ minutes: 1 })

duration.add({ seconds: 90 })
duration.formatted.value   // "00:02:30"
duration.humanLike.value   // "2 minutes, 30 seconds"

duration.subtract({ minutes: 5 })
duration.formatted.value   // "-00:02:30"
duration.isNegative.value  // true

duration.reset()           // back to 0
```

### Reactive input

```ts
const seconds = ref(30)
const d = useDurationFromSeconds(seconds)
seconds.value = 90
d.formatted.value // "00:01:30"
```

`add`/`subtract`/`set` are kept as an offset from the input, so they still apply when the input changes.

## API

### `useDuration(initial?, options?)`

- `initial`: `MaybeRefOrGetter<DurationObjectUnits>` (default `{ hours: 0, minutes: 0, seconds: 0 }`)
- `options`: [`DurationDisplayOptions`](../useDurationDisplay#options): `useWeek`, `useMonth`, `useYear`, `locale`

Returns everything from `useDurationDisplay`, plus:

| Name | Description |
|---|---|
| `luxon` | `ComputedRef<Duration>` current value |
| `set(units)` | Make the duration exactly `units` |
| `add(units)` / `subtract(units)` | Adjust it |
| `reset()` | Back to zero |
| `toggleWeek(value?)` | Turn the weeks unit on/off; returns the new value |
| `toFormat(fmt)` / `toHuman(opts?)` | Luxon formatting |

### Helpers

`useDurationFromMilliseconds`, `useDurationFromSeconds`, `useDurationFromMinutes`, `useDurationFromHours`, `useDurationFromDays`: each takes a number, ref or getter (tracked reactively) and optional options.
