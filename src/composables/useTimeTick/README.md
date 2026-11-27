# `useTimeTick`

A lightweight Vue 3 composable for running code on every animation frame (using `requestAnimationFrame`), or at most every `interval` ms, with automatic cleanup when the effect scope is disposed.

Running many timers? [`useTimeTickShared`](../useTimeTickShared) puts them all on one loop.

---

## Features

- Calls your callback every animation frame, or at most every `interval` ms
- Provides `deltaMs` (time since the previous call) and `now` (timestamp)
- Reactive `isRunning` state
- A throwing callback is logged and ticking continues
- Safe cleanup via `onScopeDispose` (if inside a Vue effect scope)

---

## Usage

```ts
import { useTimeTick } from 'szutils.vue'

const { run, stop, isRunning } = useTimeTick({
  interval: 1000, // optional: about once a second
  onTick: (deltaMs, now) => {
    console.log(`Elapsed: ${deltaMs}ms, Timestamp: ${now}`)
  }
})

run()
stop()
```

---

## API

### `useTimeTick(options)`

| Option | Description |
|---|---|
| `onTick(deltaMs, now)` | Called each tick |
| `interval` | Minimum ms between calls (default 0: every frame) |

Returns:

- `run()`: Start the loop
- `stop()`: Stop the loop
- `isRunning`: `ComputedRef<boolean>`

Ticks follow animation frames, so an `interval` call may come a few ms late, and none come while the tab is hidden; `deltaMs` always reports the real gap.

---

## Cleanup

If used inside a Vue component or effect scope, the timer is automatically stopped when the scope is disposed.
