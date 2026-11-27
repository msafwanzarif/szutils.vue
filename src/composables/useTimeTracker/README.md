# 📘 `useTimeTracker`

A Vue 3 composable for time tracking: record sessions, group them by date, compute stats and streaks, run a live timer, and save/load everything as JSON.

---

## ✨ Features

- Record time with start + end, start + duration, or duration only
- Live timer: `run()` / `stop()` records a session
- Reactive grouping by **day**, **week** (configurable week start) and **month**
- Stats: min, max, avg, total, count
- Streaks: current and best run of consecutive days
- "Today"/"this week" values roll over at midnight
- `toJSON()` / `loadFromJSON()` for persistence
- Metadata via [`useMetas`](../useMetas): label, note, tags, custom keys
- Entries that end before they start are rejected

---

## 🚀 Usage

```ts
import { useTimeTracker } from 'szutils.vue'

const tracker = useTimeTracker()                          // auto-generated id
const named = useTimeTracker('tracker-1', 'My Session Log')
const sundayWeeks = useTimeTracker('t2', 'Log', { weekStart: 7 })
```

### Add entries

Each returns the new entry's id, or `null` (with a console warning) if the entry would end before it starts.

```ts
tracker.record(DateTime.now(), { minutes: 5 }, 'Standup Meeting')          // start + duration
tracker.recordDuration({ seconds: 30 }, undefined, 'Quick Task')          // ends now
tracker.recordTime(DateTime.now().minus({ minutes: 10 }), DateTime.now(), 'Retrospective')
```

### Live timer

```ts
tracker.run('Deep work')
tracker.currentElapsed.value  // ms so far
tracker.startedAt.value       // epoch ms
const entryId = tracker.stop() // records the session, returns its id
tracker.resetTimer()          // discard without recording
```

### Edit / delete

```ts
tracker.updateEntry(entryId, { note: 'Updated', start: DateTime.now().minus({ minutes: 15 }) }) // false if invalid
tracker.deleteEntry(entryId)
```

### Save / load

```ts
localStorage.setItem('log', JSON.stringify(tracker.toJSON()))
tracker.loadFromJSON(JSON.parse(localStorage.getItem('log')!))
```

Entries are stored with epoch-millisecond `start`/`end` (ISO strings are accepted when loading), alongside the metadata.

---

## 📊 Computed values

```ts
tracker.entries          // raw entries
tracker.computedEntries  // + duration, totalSeconds
tracker.groupedByDay / groupedByWeek / groupedByMonth   // Record<key, { date, entries, totalSeconds }>
tracker.entriesToday / entriesYesterday / entriesThisWeek / entriesLastWeek / entriesThisMonth / entriesLastMonth
tracker.dailyStats / weeklyStats / monthlyStats / allTimeStats  // { min, max, avg, total, count } in seconds
tracker.currentStreak    // consecutive days with entries, ending today or yesterday
tracker.bestStreak       // longest such run
```

Daily/weekly/monthly stats cover periods that have entries; empty periods aren't counted as zero.

---

## 🆔 IDs

- `tracker.id`: reactive tracker id (`trackerId` is a deprecated plain-string copy)
- Each entry has a short crypto-random id

---

## 🧩 TypeScript

`UseTimeTracker`, `TimeTrackerJSON`, `TimeTrackerOptions`, `TrackerEntryRaw`, `TrackerEntryComputed`, `TrackerGroup` and `TimeTrackerStatsSummary` are exported from `szutils.vue`.
