# `useTimeTickShared`

Like [`useTimeTick`](../useTimeTick), but every timer shares **one** `requestAnimationFrame` loop. Use it when a page runs many timers (lists of stopwatches, several trackers): one loop is cheaper than one per timer. `useTimer` and `useTimeTracker` use it internally.

---

## Features

- One shared animation-frame loop, started when the first timer runs and stopped when the last one stops
- Per-timer `interval` (minimum ms between calls)
- `length`: how many shared timers are running, passed to callbacks
- One timer's callback throwing doesn't stop the others
- `run()` twice is a no-op; `onStop` fires only when a running timer stops
- Stopped automatically when the component or effect scope is disposed

---

## Usage

```ts
import { ref } from 'vue'
import { useTimeTickShared } from 'szutils.vue'

const elapsed = ref(0)

const { run, stop, isRunning } = useTimeTickShared({
  onTick: (deltaMs, now, length) => {
    elapsed.value += deltaMs
  },
  onStop: (length) => {
    console.log(`${length} timers still running`)
  },
  interval: 0, // every frame (default)
})

run()
stop()
```

---

## API

### `useTimeTickShared(options)`

| Option | Description |
|---|---|
| `onTick(deltaMs, now, length)` | `deltaMs` since this timer's previous call; `length` = timers running |
| `onStop(length)` | After this timer stops; `length` = timers still running |
| `interval` | Minimum ms between this timer's calls (default 0) |

Returns:

- `run()`: Add this timer to the shared loop
- `stop()`: Remove it (the loop stops when none are left)
- `isRunning`: `Ref<boolean>`

---

## Demo

See [`Demo.vue`](./Demo.vue): three timers on one loop, one with a 1-second interval.
