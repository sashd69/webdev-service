"use client"

import { useSyncExternalStore } from "react"

const noop = () => () => {}

/** Today's local date as yyyy-mm-dd. */
export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

/**
 * Today's date, read on the client only ("" during prerender), so the static page never bakes in
 * the build day.
 */
export function useToday() {
  return useSyncExternalStore(noop, todayISO, () => "")
}
