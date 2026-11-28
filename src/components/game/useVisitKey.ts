"use client";

import { useLayoutEffect, useState } from "react";

/**
 * With `cacheComponents` on, Next.js keeps a visited route mounted but hidden (React <Activity>)
 * and shows it again with its old state. Pages that pick their content when they mount (which room
 * is open, which questions to ask) must start fresh on every visit instead.
 *
 * Returns a number that changes each time the page is hidden. Use it as a React `key`.
 * The layout-effect cleanup runs synchronously as the route is hidden, so the next visit
 * renders fresh with no flash of stale content (pattern from the Next.js "Preserving UI state" guide).
 */
export function useVisitKey(): number {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((v) => v + 1), []);
  return visit;
}
