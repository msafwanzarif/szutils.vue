# useHabitTracker

A reactive Vue 3 utility for tracking daily, weekly, and monthly habits with goals, minimums, off-days, breaks, streaks, and optional Firebase sync.

---

## 🔧 Setup

```ts
import { useHabitTracker } from 'szutils.vue'

const tracker = useHabitTracker('reading', { initialLabel: 'Reading' })
```

Calling `useHabitTracker` again with the same id returns the **same** tracker (shared across components).

### Options

| Option | Description |
|---|---|
| `initialLabel` | Label for a new tracker (also updates an existing one) |
| `weekStart` | First day of the week, 1 (Monday, default) … 7 (Sunday) |
| `firebaseDoc` | A `useFirebaseDoc` instance to sync with |
| `syncWithFirebase` | Boolean/ref/getter: sync only while true |
| `allowOffline` | If the local copy is newer than Firestore's (edited offline), push it up |
| `skipWatcher` | Read-only access: don't attach any sync watchers |

---

## 🧠 State (reactive)

```ts
label: Ref<string | undefined>
entries: Ref<HabitEntry[]>            // { id, timestamp: DateTime, reps, note? }
dailyGoals, weeklyGoals, monthlyGoals: Ref<GoalRecord[]>   // { startDate, target }
offDayRecords: Ref<OffDayRecord[]>    // { startDate, days: weekday numbers 1–7 }
dayBreaks, weekBreaks, monthBreaks: Ref<string[]>          // date keys
minDaily, minWeekly, minMonthly: Ref<number>               // default 1
```

---

## 📦 Methods

```ts
recordRep(reps, note?, date?): string            // returns the entry id
updateRep(id, { reps?, note?, timestamp? })      // 0 and '' are valid; `rep` is a deprecated alias
deleteRep(id)

setGoal(type, target, date?)                     // type: 1 day, 2 week, 3 month
setDailyGoal / setWeeklyGoal / setMonthlyGoal(target, date?)
removeGoal(dateKey, type)

setOffDay(startDate, days)                       // off-days from startDate onwards
toggleOffDay(weekday, date?)                     // keeps the off-days already in effect

setBreak(type, date?)
removeBreak(type, date?)
toggleBreak(type, date?): boolean                // true if it's now a break
```

Goals and off-days apply from their `startDate` until the next record.

---

## ✅ Passing, success and streaks

For each day/week/month:

- **passed**: at least one rep *and* at least the minimum (`minDaily` etc.)
- **success**: reached the goal
- **missed**: not passed, not an off-day/break, and the period is over
- **overtime**: passed on an off-day/break

Off-days and breaks don't break a streak. The current period isn't counted as missed until it ends, so today's streak survives until midnight.

---

## 📊 Groups & stats

```ts
dailyGroups, weeklyGroups, monthlyGroups: ComputedRef<GroupRecord[]>
dailyStats, weeklyStats, monthlyStats: ComputedRef<CustomStats>
allTimeStats: ComputedRef<StatsSummary>
personalBest, lifeTimeTotal
```

Groups run from the first entry up to **today**, so periods missed since the last entry count.

```ts
GroupRecord {
  key: string           // '2026-11-22', '2026-W47' or '2026-11'
  entries: ComputedEntry[]
  totalReps: number
  targetReps: number
  isOff: boolean        // off-day or break
  passed: boolean
  success: boolean
  missed: boolean
  overtime: boolean
  passedStreak: number
  successStreak: number
}
```

---

## 🧪 Shortcuts

These roll over at midnight:

```ts
today, thisWeek, thisMonth: ComputedRef<StatusSummary>
entriesToday, entriesYesterday, entriesThisWeek, entriesLastWeek, entriesThisMonth, entriesLastMonth   // GroupRecord
entriesTodayRaw, …                                                                                        // ComputedEntry[]
```

```ts
StatusSummary {
  isBreak: boolean
  isOff: boolean
  goal: number
  progress: number
  isPassed: boolean
  isSuccess: boolean
  best: number
  passedStreak: number
  successStreak: number
}
```

---

## 🔎 query / check

```ts
query.getGoal(type, date?): number
query.getCustomGroups(type, start?, end?): GroupRecord[]
query.getCustomStats(type, start?, end?): CustomStats
query.getEntries(typeOrName, date?): GroupRecord     // 1|2|3 or 'today' | 'yesterday' | 'week' | 'lastWeek' | 'month' | 'lastMonth'
query.getStatus(type, date?): StatusSummary

check.isBreakDay(date) / isBreakWeek(date) / isBreakMonth(date)
check.isBreak(date, type)
check.isOffDay(date)
```

---

## 💾 Persistence & sync

```ts
localStorage.setItem('habit', JSON.stringify(tracker.toJSON(true)))   // true = include version
tracker.loadFromJSON(JSON.parse(localStorage.getItem('habit')!))
```

With `firebaseDoc`, every edit is saved while `syncWithFirebase` is true, and changes from other devices are loaded. Data that just arrived from Firestore isn't saved straight back. Sync watchers are cleaned up when the component or effect scope (e.g. a Pinia store) that asked for them is disposed. Conflicts are resolved by newest version (a `Date.now()` timestamp) for the whole tracker.

---

## 🧪 Demos

- **entries.vue**: logging reps with diary and stats
- **settings.vue**: thresholds, goals, breaks
- **dashboard.vue**: yesterday, today and this week

---

## 🧩 TypeScript

`UseHabitTracker`, `HabitTrackerJSON`, `HabitTrackerOptions`, `GroupRecord`, `StatusSummary`, `CustomStats`, `UpdateRepPayload` and the rest are exported from `szutils.vue`.
