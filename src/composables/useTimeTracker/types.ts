import { DateTime, Duration } from "luxon"
import type { WeekStart } from "../../utility"

export interface TimeTrackerOptions {
  /** First day of the week for weekly grouping: 1 (Monday, default) … 7 (Sunday) */
  weekStart?: WeekStart
}

export interface TrackerEntryRaw {
  id: string
  start: DateTime
  end: DateTime
  note?: string
}

export interface TrackerEntryComputed {
  id: string
  start: DateTime
  end: DateTime
  duration: Duration
  totalSeconds: number
  note?: string
}

export interface TrackerGroup {
  date: string
  entries: TrackerEntryComputed[]
  totalSeconds: number
}

export interface StatsSummary {
  min: number
  max: number
  avg: number
  total: number
  count: number
}

/** Serialised form from `toJSON()`; custom meta keys are stored alongside */
export interface TimeTrackerJSON {
  id: string
  label: string
  note: string
  tags: string[]
  entries: {
    id: string
    /** epoch milliseconds (ISO strings are also accepted when loading) */
    start: number | string
    end: number | string
    note?: string
  }[]
  [customMeta: string]: unknown
}
