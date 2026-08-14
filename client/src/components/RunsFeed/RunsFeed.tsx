import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AssistiveText,
  Button,
  CardDescription,
  DateTime,
  H3,
  LinkCard,
} from "@homecode/ui";

import { fetchLatestRuns, WorkflowRun } from "../../services/github";
import { useSubscriptions } from "../../stores/subscriptions";
import shared from "../../styles/shared.styl";
import { cn } from "../../utils/cn";
import LoadingState from "../LoadingState";
import RunStatusBadge from "../RunStatusBadge/RunStatusBadge";

import S from "./RunsFeed.styl";

const POLL_MS = 45_000;
const MS_PER_DAY = 86_400_000;
const INITIAL_DAY_LIMIT = 1;

const refreshListeners = new Set<() => void>();
let refreshImpl: (() => void) | null = null;
let refreshLoading = false;

function emitRefreshState() {
  refreshListeners.forEach((fn) => fn());
}

export function useRunsRefresh() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const onChange = () => setTick((n) => n + 1);
    refreshListeners.add(onChange);
    return () => {
      refreshListeners.delete(onChange);
    };
  }, []);

  return {
    refresh: () => refreshImpl?.(),
    loading: refreshLoading,
  };
}

function runTimestamp(run: WorkflowRun) {
  return run.updated_at || run.run_started_at || run.created_at;
}

function startOfLocalDay(value: Date) {
  return new Date(
    value.getFullYear(),
    value.getMonth(),
    value.getDate(),
  ).getTime();
}

function startOfYesterdayIso() {
  const start = new Date(startOfLocalDay(new Date()));
  start.setDate(start.getDate() - 1);
  return start.toISOString();
}

function daysAgo(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 0;
  const then = startOfLocalDay(date);
  const today = startOfLocalDay(new Date());
  const days = Math.round((today - then) / MS_PER_DAY);
  return Number.isFinite(days) ? Math.max(0, days) : 0;
}

function dayHeading(days: number) {
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days} days ago`;
}

type DayGroup = {
  days: number;
  heading: string;
  runs: WorkflowRun[];
};

function groupRunsByDay(runs: WorkflowRun[]): DayGroup[] {
  const groups = new Map<number, DayGroup>();

  for (const run of runs) {
    const days = daysAgo(runTimestamp(run));
    const existing = groups.get(days);
    if (existing) {
      existing.runs.push(run);
    } else {
      groups.set(days, { days, heading: dayHeading(days), runs: [run] });
    }
  }

  return [...groups.values()].sort((a, b) => a.days - b.days);
}

function mergeRuns(
  incoming: WorkflowRun[],
  prev: WorkflowRun[],
  sinceIso?: string,
) {
  const byId = new Map<number, WorkflowRun>();
  const incomingIds = new Set(incoming.map((run) => run.id));
  const sinceMs = sinceIso ? Date.parse(sinceIso) : NaN;

  for (const run of prev) {
    const ts = Date.parse(runTimestamp(run));
    const inWindow = !Number.isNaN(sinceMs) && ts >= sinceMs;
    if (inWindow && !incomingIds.has(run.id)) continue;
    byId.set(run.id, run);
  }

  for (const run of incoming) {
    byId.set(run.id, run);
  }

  return [...byId.values()].sort(
    (a, b) => Date.parse(runTimestamp(b)) - Date.parse(runTimestamp(a)),
  );
}

function oldestRunIso(runs: WorkflowRun[]) {
  let oldest = "";
  let oldestMs = Infinity;
  for (const run of runs) {
    const ts = Date.parse(runTimestamp(run));
    if (ts < oldestMs) {
      oldestMs = ts;
      oldest = runTimestamp(run);
    }
  }
  return oldest;
}

function RunCard({ run }: { run: WorkflowRun }) {
  return (
    <LinkCard
      href={run.html_url}
      paddingSize="s"
      className={cn(shared.appCard, S.runCard)}
    >
      <div className={S.runCardTop}>
        <span className={S.runRepo}>{run.repo}</span>
        <RunStatusBadge run={run} />
      </div>
      <div className={S.runTitle}>{run.display_title || run.name}</div>
      <CardDescription>
        {run.head_branch && `${run.head_branch} · `}
        started{" "}
        <DateTime value={run.run_started_at || run.created_at} format="lll" />
        {" · "}
        updated <DateTime value={run.updated_at} format="lll" />
      </CardDescription>
    </LinkCard>
  );
}

export default function RunsFeed() {
  const { subscriptions, loading: subsLoading } = useSubscriptions();
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visibleDayLimit, setVisibleDayLimit] = useState(INITIAL_DAY_LIMIT);
  const [exhausted, setExhausted] = useState(false);
  const hasSubscriptions = subscriptions.length > 0;

  const loadRuns = useCallback(
    async (silent = false) => {
      if (subsLoading) return;

      if (!hasSubscriptions) {
        setRuns([]);
        setError(null);
        setLoading(false);
        setExhausted(true);
        return;
      }

      if (!silent) {
        setLoading(true);
      }
      const since = startOfYesterdayIso();
      try {
        const data = await fetchLatestRuns({ since });
        setRuns((prev) => (silent ? mergeRuns(data, prev, since) : data));
        setError(null);
        if (!silent) {
          setVisibleDayLimit(INITIAL_DAY_LIMIT);
          setExhausted(false);
        }
      } catch (err) {
        console.error("Failed to load runs:", err);
        setError("Failed to load workflow runs");
      } finally {
        setLoading(false);
      }
    },
    [hasSubscriptions, subsLoading],
  );

  useEffect(() => {
    loadRuns();
    const id = setInterval(() => loadRuns(true), POLL_MS);
    return () => clearInterval(id);
  }, [loadRuns]);

  useEffect(() => {
    refreshImpl = () => {
      void loadRuns();
    };
    return () => {
      refreshImpl = null;
    };
  }, [loadRuns]);

  useEffect(() => {
    refreshLoading = loading;
    emitRefreshState();
  }, [loading]);

  const groups = useMemo(() => groupRunsByDay(runs), [runs]);
  const visibleGroups = groups.filter((group) => group.days <= visibleDayLimit);
  const nextHiddenGroup = groups.find((group) => group.days > visibleDayLimit);
  const showLoadMore =
    hasSubscriptions &&
    !error &&
    (Boolean(nextHiddenGroup) || (runs.length > 0 && !exhausted));

  const loadMore = async () => {
    if (nextHiddenGroup) {
      setVisibleDayLimit(nextHiddenGroup.days);
      return;
    }

    if (exhausted || loadingMore || runs.length === 0) return;

    setLoadingMore(true);
    try {
      const more = await fetchLatestRuns({ before: oldestRunIso(runs) });
      if (more.length === 0) {
        setExhausted(true);
        return;
      }
      const merged = mergeRuns(more, runs);
      setRuns(merged);
      const next = groupRunsByDay(merged).find(
        (group) => group.days > visibleDayLimit,
      );
      if (next) {
        setVisibleDayLimit(next.days);
      } else {
        setExhausted(true);
      }
    } catch (err) {
      console.error("Failed to load more runs:", err);
      setError("Failed to load workflow runs");
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className={S.runsFeed}>
      {error && <AssistiveText variant="danger">{error}</AssistiveText>}

      {subsLoading && <LoadingState>Loading subscriptions...</LoadingState>}

      {!subsLoading && !hasSubscriptions && (
        <AssistiveText>
          Subscribe to repositories or workflows to see their Actions runs.
        </AssistiveText>
      )}

      {hasSubscriptions && loading && runs.length === 0 && (
        <LoadingState>Loading runs…</LoadingState>
      )}

      {hasSubscriptions && !loading && runs.length === 0 && !error && (
        <AssistiveText>
          No recent workflow runs for your subscriptions.
        </AssistiveText>
      )}

      {hasSubscriptions &&
        !loading &&
        runs.length > 0 &&
        visibleGroups.length === 0 &&
        !error && (
          <AssistiveText>No workflow runs today or yesterday.</AssistiveText>
        )}

      {visibleGroups.length > 0 && (
        <div className={cn(shared.stack, S.feedStack)}>
          {visibleGroups.map((group) => (
            <section key={group.days} className={S.dayGroup}>
              <H3>
                <span>{group.heading}</span>
              </H3>
              <div className={shared.stack}>
                {group.runs.map((run) => (
                  <RunCard key={run.id} run={run} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {showLoadMore && (
        <div className={S.loadMore}>
          <Button
            type="button"
            round
            onClick={loadMore}
            loading={loadingMore}
            disabled={loadingMore}
          >
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
