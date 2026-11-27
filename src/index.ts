// Durations
export * from './composables/useDuration';
export * from './composables/useDurationDisplay'
export * from './composables/useDurationDisplay/component'

// Timers
export { useTimer } from './composables/useTimer';
export type { UseTimerOptions } from './composables/useTimer';
export { useTimeTick } from './composables/useTimeTick'
export type { UseTimeTickOptions } from './composables/useTimeTick'
export { useTimeTickShared } from './composables/useTimeTickShared'
export type { UseTimeTickSharedOptions } from './composables/useTimeTickShared'

// Trackers
export { useHabitTracker } from './composables/useHabitTracker';
export type * from './composables/useHabitTracker/types';
export { useTimeTracker } from './composables/useTimeTracker';
export type { UseTimeTracker } from './composables/useTimeTracker';
export type {
  TimeTrackerOptions, TimeTrackerJSON, TrackerEntryRaw, TrackerEntryComputed, TrackerGroup,
  // same shape as the habit tracker's StatsSummary
  StatsSummary as TimeTrackerStatsSummary,
} from './composables/useTimeTracker/types';
export { useMetas } from './composables/useMetas';

// Firebase
export { useFirebaseDb, firebaseAppList } from './composables/useFirebaseDb';
export { useFirebaseDoc } from './composables/useFirebaseDoc';
export type { UseFirebaseDoc, UseFirebaseDocOptions } from './composables/useFirebaseDoc';
export { useFirebaseDocListener, acquireDocListener } from './composables/useFirebaseDocListener';
export type { DocListenerHandle } from './composables/useFirebaseDocListener';
// for updateFields({ someKey: deleteField() })
export { deleteField } from 'firebase/firestore';

// Utilities
export {
  generateId, getDateKey, toDateTime, startOfPeriod, endOfPeriod, useCurrentDay,
  computeEntryStats,
} from './utility';
export type { WeekStart } from './utility';
