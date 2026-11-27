# szutils.vue

A modular Vue 3 composables collection designed for reactive productivity, time tracking, habit building, and Firebase integration. Each utility is independently packaged, documented, and demo-ready with comprehensive TypeScript support.

> 🔧 Built with Vite + TypeScript  
> 📦 Published as ESM & UMD on npm and CDN 
> 🎯 Lightweight and reactive Vue composables
> 🔥 Firebase integration with authentication & real-time sync

## 🚀 Quick Start & Demo

To run the interactive demo app and explore all composables:

```bash
# Install dependencies in root
npm install

# Navigate to the demo app
cd lab/vite

# Install demo app dependencies
npm install

# Start the demo app
npm run dev
```

The demo app showcases all composables with interactive examples and live code demos.

---

## 📚 Utilities

### 1. [`useDuration`](./src/composables/useDuration)

An adjustable, reactive Luxon duration (arithmetic, not a stopwatch; see `useTimer` for that).  
✅ `set()`, `add()`, `subtract()`, `reset()`, with every `useDurationDisplay` output.

---

### 2. [`useDurationDisplay`](./src/composables/useDurationDisplay)

Format and display durations in a readable way with renderless components.  
✅ Timer strings and readable text in English, Bahasa Melayu or any locale; optional weeks, months, years; negative durations.  
✅ Includes renderless Vue components for flexible duration display in templates.

---

### 3. [`useTimeTracker`](./src/composables/useTimeTracker)

Track how much time has been spent doing something — session-by-session or continuously.  
✅ Entries, a live timer, streaks, grouping by day/week/month, stats, and JSON save/load.

---

### 4. [`useHabitTracker`](./src/composables/useHabitTracker)

A powerful daily/weekly/monthly habit tracker with goal setting, breaks, off-days, and personal best tracking.  
✅ Tracks reps, calculates pass/success, off/break days and streaks; JSON persistence and optional Firebase sync.

> Demos:
- `entries.vue` — record reps, diary view  
- `settings.vue` — goal/offday/break configuration  
- `dashboard.vue` — summary of performance

---

### 5. [`useMetas`](./src/composables/useMetas)

Reactive metadata management for composables and utilities.  
✅ Store, update, and retrieve meta info for tracking and display.

---

### 6. [`useTimer`](./src/composables/useTimer)

A stopwatch with optional countdown.  
✅ Start, pause, resume, stop, reset; `target`/`remaining`/`onComplete`; JSON save/load.

---

### 7. [`useTimeTick`](./src/composables/useTimeTick)

Run code every animation frame, or at most every `interval` ms.  
✅ Reports the time since the last tick; cleans up with the component.

---

### 8. [`useTimeTickShared`](./src/composables/useTimeTickShared)

Like `useTimeTick`, but every timer shares one animation-frame loop.  
✅ Per-timer intervals; one failing callback doesn't stop the others.

---

### 9. [`useFirebaseDb`](./src/composables/useFirebaseDb)

Firebase Firestore database integration with complete authentication suite.  
✅ Email/password and Google sign-in (with redirect fallback), password reset, email verification, multi-project.  
✅ Reactive user state with an `authReady` flag; works in components and Pinia stores.

---

### 10. [`useFirebaseDoc`](./src/composables/useFirebaseDoc)

Reactive Firestore document management with real-time synchronization and callbacks.  
✅ Live data, save (rapid saves combined, never dropped), partial update, delete, document switching.  
✅ Typed data, `onUpdate` callbacks, listener restart after login, automatic cleanup.

---

### 11. [`useFirebaseDocListener`](./src/composables/useFirebaseDocListener)

Efficient Firestore document listener with global deduplication and memory management.  
✅ Prevents duplicate listeners for the same document across components.  
✅ Automatic cleanup, shared data updates, and optimized Firebase reads for performance.

---

### 12. [Utilities](./src/utility)

`generateId`, `toDateTime`, `getDateKey`, `startOfPeriod`/`endOfPeriod` (with custom week start), `useCurrentDay` (a "today" ref that rolls over at midnight) and `computeEntryStats`.

---

## 📁 Project Structure

```
src/
├─ composables/
│   ├─ useDuration/
│   ├─ useDurationDisplay/
│   │   ├─ index.ts
│   │   ├─ component.ts        # Renderless components
│   │   ├─ README.md
│   │   └─ Demo.vue
│   ├─ useTimeTracker/
│   ├─ useHabitTracker/
│   │   ├─ index.ts
│   │   ├─ README.md
│   │   ├─ Demo.vue
│   │   ├─ demos/
│   │   │   ├─ entries.vue
│   │   │   ├─ settings.vue
│   │   │   └─ dashboard.vue
│   ├─ useMetas/
│   ├─ useTimer/
│   ├─ useTimeTick/
│   ├─ useTimeTickShared/
│   │   ├─ index.ts
│   │   ├─ README.md
│   │   └─ Demo.vue
│   ├─ useFirebaseDb/
│   │   ├─ index.ts
│   │   ├─ README.md
│   │   └─ Demo.vue
│   ├─ useFirebaseDoc/
│   │   ├─ index.ts
│   │   ├─ README.md
│   │   └─ Demo.vue
│   └─ useFirebaseDocListener/
│       ├─ index.ts
│       └─ README.md
├─ utility/
└─ components/
    └─ FormModal.vue           # Reusable form modal component
```

Each utility folder is self-contained with its own:
- `index.ts` (main logic with TypeScript support)
- `README.md` (comprehensive documentation)
- `Demo.vue` (interactive demo)
- `component.ts` (renderless components, where applicable)
- `demos/` folder (use-case demos, if needed)

## 📦 Installation

```bash
npm install szutils.vue firebase
```

`vue` (3.3+) and `firebase` (10+) are peer dependencies: the library uses your app's own copies, so a Firebase app you initialise yourself is visible to it, and Firebase isn't bundled twice.

Or use via CDN (load Vue and Luxon first; the Firebase composables aren't available in the CDN build):
```html
<script src="https://unpkg.com/szutils.vue"></script>
```

## 🧪 Tests

```bash
npm test
```

---

## 📄 License

MIT

---

## 🙌 Contributions

Contributions are welcome! Open an issue or submit a PR with ideas, improvements, or new utilities.