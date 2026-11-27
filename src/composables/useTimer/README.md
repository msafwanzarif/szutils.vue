# `useTimer`

A reactive stopwatch and countdown for Vue 3, with pause/resume, elapsed time, and persistence support.

---

## Features

- Start, pause, resume, stop, and reset
- Tracks elapsed time in milliseconds
- Optional countdown: `target`, `remaining`, `isComplete`, `onComplete`
- Pause/resume records for analysis
- Reactive state: running, paused, stopped, not started
- Formatted output via `useDurationDisplay`
- Save/load state to/from JSON (for localStorage, etc.)

Calls that don't make sense in the current state are ignored: `pause()`/`stop()` before `start()`, `pause()`/`resume()` after `stop()`.

---

## Usage

```ts
import { useTimer } from 'szutils.vue'

const {
  start, pause, resume, stop, reset,
  elapsed, isRunning, isPaused, hasStopped, notStarted,
  display, luxon,
  toJSON, loadFromJSON
} = useTimer()

start()
pause()
resume()
stop()
reset()

elapsed.value         // milliseconds elapsed
display.value.timer   // "00:01:23"
```

### Countdown

```ts
const { start, remaining, remainingDisplay, isComplete } = useTimer({
  target: 25 * 60 * 1000,            // 25 minutes; may be a ref
  onComplete: () => alert('Done!'),  // fires once
  stopOnComplete: true,              // default
})
start()
remainingDisplay.value.timer // "00:24:59"
```

---

## Options

| Option | Description |
|---|---|
| `autoStart` | Start immediately |
| `autoReset` | Reset after `stop()` |
| `refId` | Passed back to the callbacks |
| `onInterval(startedAt, endedAt, refId)` | Each running stretch (ended by pause or stop) |
| `onStop(startedAt, endedAt, pausedRecords, refId)` | When stopped |
| `target` | Countdown target in ms (number, ref or getter) |
| `onComplete(refId)` | Once, when `elapsed` reaches `target` |
| `stopOnComplete` | Stop at the target (default `true`) |

## Returns

- `start()`, `pause()`, `resume()`, `stop()`, `reset()`
- `elapsed`: `Ref<number>` (ms)
- `isRunning`, `isPaused`, `hasStopped`, `notStarted`: booleans (`hasStoped` is a deprecated alias)
- `display`: formatted parts of `elapsed` (see `useDurationDisplay`)
- `luxon`: Luxon Duration of `elapsed`
- `remaining`, `remainingDisplay`, `isComplete`: countdown values (0 / false without a `target`)
- `pausedRecords`: `[pausedAt, resumedAt][]`
- `startedAt`, `endedAt`: timestamps (ms)
- `toJSON()` / `loadFromJSON(json)`: persistence (arrays are copied both ways)

---

## Persistence Example

```ts
localStorage.setItem('timer', JSON.stringify(toJSON()))
loadFromJSON(JSON.parse(localStorage.getItem('timer')))
```

A timer saved while running keeps counting the time it was closed. A countdown that already reached its target doesn't fire `onComplete` again on load.

---

## Notes

- Ticks via the shared animation-frame loop in `useTimeTickShared`.
- Browsers pause animation frames in background tabs; the first tick after returning catches up the missed time.
