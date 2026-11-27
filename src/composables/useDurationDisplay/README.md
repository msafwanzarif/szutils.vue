# useDurationDisplay

A Vue composable for formatting and displaying durations using [Luxon](https://moment.github.io/luxon/).

## Features

- Timer, English, Bahasa Melayu and any-locale (Intl) text
- Picks units automatically: seconds up to days, plus optional weeks, months and years
- Negative durations display with a leading minus
- Reactive input and options
- **Renderless components** for flexible template usage

## Usage

### Composable API

```ts
import { ref } from 'vue'
import { useDurationDisplayFromMilliseconds } from 'szutils.vue'

const ms = ref(123456789)
const { display } = useDurationDisplayFromMilliseconds(ms, { useWeek: true, locale: 'fr' })

// display.timer     -> "1d 10:17:36"
// display.normal    -> "1 day, 10 hours, 17 minutes, 36.789 seconds"
// display.bahasa    -> "1 hari, 10 jam, 17 minit, 36.789 saat"
// display.localized -> "1 jour, 10 heures, 17 minutes, 36,789 secondes"
// (weeks only appear from 7 days up, when useWeek is on)
```

### Renderless Components

```vue
<template>
  <DurationDisplayFromMilliseconds
    :milliseconds="inputMs"
    :options="{ useWeek: true }"
    v-slot="{ humanLike, display }"
  >
    <div><strong>Human readable:</strong> {{ humanLike }}</div>
    <div><strong>Custom format:</strong> {{ display.hours }}:{{ display.minutes }}:{{ display.seconds }}</div>
  </DurationDisplayFromMilliseconds>
</template>

<script setup>
import { ref } from 'vue'
import { DurationDisplayFromMilliseconds } from 'szutils.vue'
const inputMs = ref(5000000)
</script>
```

Available components: `DurationDisplay` (takes a Luxon `duration`), `DurationDisplayFromMilliseconds`, `DurationDisplayFromSeconds`, `DurationDisplayFromMinutes`, `DurationDisplayFromHours`, `DurationDisplayFromDays`, `DurationDisplayFromWeeks`. Every value below is available as a slot prop.

## Options

`DurationDisplayOptions` (all optional, may be a ref/getter):

| Option | Default | Description |
|---|---|---|
| `useWeek` | `false` | Show weeks as their own unit |
| `useMonth` | `false` | Show months (approximate: 30 days) |
| `useYear` | `false` | Show years (approximate: 365 days) |
| `locale` | `'en'` | Locale for `localized`, e.g. `'ms'`, `'fr'` |

Months and years use fixed sizes (a month is 30 days, a year 365 days), so they're for readable display, not calendar maths.

## API

### `useDurationDisplay(luxon: MaybeRefOrGetter<Duration>, options?: MaybeRefOrGetter<DurationDisplayOptions>)`

Returns:

- `display`: `{ years, months, weeks, days, hours, minutes, seconds, milliseconds, sign, timer, timerMilli, normal, bahasa, localized }` (strings)
- `years`, `months`, `weeks`, `days`, `hours`, `minutes`, `seconds`, `milliseconds`: unit values (magnitude; see `isNegative`)
- `isNegative`: `true` when the duration is below zero
- `normalized`: the magnitude as a Luxon Duration in the displayed units
- `formatted`, `formattedToMilli`: timer strings, e.g. `"2d 03:04:05"`
- `humanLike`, `bahasa`, `localized`: readable text
- `toLocaleHuman(locale)`: readable text in any locale
- `asMilliseconds` … `asYears`: signed totals

### Helper Functions

`useDurationDisplayFromMilliseconds`, `useDurationDisplayFromSeconds`, `useDurationDisplayFromMinutes`, `useDurationDisplayFromHours`, `useDurationDisplayFromDays`, `useDurationDisplayFromWeeks`: each takes a number, ref or getter and optional options.

## Demo

See [`Demo.vue`](./Demo.vue) for a live example.
