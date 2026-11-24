import {
  AssistiveText,
  Button,
  CardDescription,
  DateTime,
  Gap,
  GridLayout,
  H3,
  LinkCard,
  TextShimmer,
} from "@homecode/ui";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  WorkflowRun,
  fetchLatestRuns,
  lookupWorkflowRuns,
} from "../../services/github";
import {
  enableLiveBuildSounds,
  playBuildOutcome,
  rememberBuildOutcome,
} from "../../services/buildSounds";
import { isPendingRun, statusTone } from "../../utils/runStatus";

import LoadingState from "../LoadingState";
import RunStatusBadge from "../RunStatusBadge/RunStatusBadge";
import S from "./RunsFeed.styl";
import { cn } from "../../utils/cn";
import { setPushNoticeHandler } from "../../services/pushInbox";
import shared from "../../styles/shared.styl";
import { useSubscriptions } from "../../stores/subscriptions";

const POLL_MS = 45_000;
const MS_PER_DAY = 86_400_000;
const INITIAL_DAY_LIMIT = 1;
const STORAGE_KEY = "mygh:runs";

const refreshListeners = new Set<() => void>();
const runListeners = new Set<(runs: WorkflowRun[]) => void>();
let refreshImpl: ((silent?: boolean) => void) | null = null;
let refreshLoading = true;
let runsCache: WorkflowRun[] = [];
let initialSyncDone = false;

export type WorkflowRunNotice = {
  id?: number;
  runId?: number;
  runAttempt?: number;
  runStartedAt?: string;
  event?: string;
  status?: string;
  conclusion?: string | null;
  owner?: string;
  repo?: string;
  workflowName?: string;
  url?: string;
  createdAt?: number;
  updatedAt?: number | string;
};

function isWorkflowRun(value: unknown): value is WorkflowRun {
  if (!value || typeof value !== "object") return false;
  const run = value as WorkflowRun;
  return (
    typeof run.id === "number" &&
    typeof run.name === "string" &&
    typeof run.status === "string" &&
    typeof run.html_url === "string" &&
    typeof run.repo === "string" &&
    typeof run.created_at === "string" &&
    typeof run.updated_at === "string"
  );
}

function loadCachedRuns(): WorkflowRun[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isWorkflowRun)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function persistCachedRuns(runs: WorkflowRun[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
  } catch {
    // quota / private mode
  }
}

runsCache = loadCachedRuns();
for (const run of runsCache) {
  rememberBuildOutcome(run);
}

function publishRuns(next: WorkflowRun[]) {
  runsCache = next;
  persistCachedRuns(next);
  runListeners.forEach((fn) => fn(next));
}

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

  const refresh = useCallback((silent?: boolean) => {
    refreshImpl?.(silent);
  }, []);

  return {
    refresh,
    loading: refreshLoading,
  };
}

function noticeStatus(notice: WorkflowRunNotice) {
  if (notice.status) return notice.status;
  if (notice.event === "started") return "in_progress";
  if (notice.event === "completed" || notice.event === "failed") {
    return "completed";
  }
  return undefined;
}

function noticeConclusion(notice: WorkflowRunNotice) {
  if (notice.conclusion != null) return notice.conclusion;
  if (notice.event === "completed") return "success";
  if (notice.event === "failed") return "failure";
  return null;
}

function noticeTimestamp(value: number | string | undefined, fallback: string) {
  if (value == null || value === "") return fallback;
  const ms = typeof value === "number" ? value : Date.parse(String(value));
  return Number.isFinite(ms) ? new Date(ms).toISOString() : fallback;
}

function repoFromHtmlUrl(url: string) {
  try {
    const path = new URL(url).pathname.split("/").filter(Boolean);
    if (path[2] === "actions" && path[0] && path[1]) {
      return `${path[0]}/${path[1]}`;
    }
  } catch {
    // ignore
  }
  return "";
}

export function applyWorkflowRunNotification(
  notice: WorkflowRunNotice,
  hydrate = false,
) {
  const runId = notice.runId ?? notice.id;
  if (runId != null) {
    const payload = { ...notice, runId };
    if (hydrate) {
      rememberBuildOutcome(payload);
    } else {
      playBuildOutcome(payload);
    }
  }
  publishRuns(patchRunsFromNotice(runsCache, notice));
}

setPushNoticeHandler(applyWorkflowRunNotification);

function patchRunsFromNotice(
  prev: WorkflowRun[],
  notice: WorkflowRunNotice,
): WorkflowRun[] {
  const runId = Number(notice.runId ?? notice.id);
  if (!Number.isFinite(runId)) return prev;

  const status = noticeStatus(notice);
  const conclusion = noticeConclusion(notice);
  const now = new Date().toISOString();
  const existing = prev.find((run) => run.id === runId);
  const nextStatus = status || existing?.status;

  const attempt = {
    ...(notice.runAttempt != null ? { run_attempt: notice.runAttempt } : {}),
    ...(notice.runStartedAt ? { run_started_at: notice.runStartedAt } : {}),
  };

  if (
    existing &&
    nextStatus &&
    !isPendingRun(existing) &&
    isPendingRun({ status: nextStatus, conclusion }) &&
    !isLaterAttempt(existing, attempt)
  ) {
    return prev;
  }

  if (existing) {
    return mergeRuns(
      [
        {
          ...existing,
          ...attempt,
          ...(status ? { status } : {}),
          conclusion,
          updated_at: noticeTimestamp(notice.updatedAt, now),
        },
      ],
      prev,
    );
  }

  if (!status) return prev;

  return mergeRuns(
    [
      {
        id: runId,
        name: notice.workflowName || "Workflow",
        status,
        conclusion,
        html_url: notice.url || "",
        repo:
          notice.owner && notice.repo ? `${notice.owner}/${notice.repo}` : "",
        created_at: noticeTimestamp(notice.createdAt, now),
        updated_at: noticeTimestamp(notice.updatedAt, now),
        ...attempt,
      },
    ],
    prev,
  );
}

// A re-run keeps the run id, so a finished run going back to in progress is
// only stale data when it is not a newer attempt of that run.
function isLaterAttempt(
  prev: WorkflowRun,
  next: Pick<WorkflowRun, "run_attempt" | "run_started_at">,
) {
  if (prev.run_attempt != null && next.run_attempt != null) {
    return next.run_attempt > prev.run_attempt;
  }
  const prevStart = Date.parse(prev.run_started_at || "");
  const nextStart = Date.parse(next.run_started_at || "");
  return (
    Number.isFinite(prevStart) &&
    Number.isFinite(nextStart) &&
    nextStart > prevStart
  );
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

function notifyRunTransitions(prev: WorkflowRun[], next: WorkflowRun[]) {
  const prevById = new Map(prev.map((run) => [run.id, run]));
  for (const run of next) {
    const old = prevById.get(run.id);
    if (isPendingRun(run)) {
      // New run, or a re-run of a finished one: it just started.
      if (!old || !isPendingRun(old)) playBuildOutcome(run);
      continue;
    }
    if (!old || !isPendingRun(old)) continue;
    const tone = statusTone(run);
    if (tone === "success" || tone === "failure") {
      playBuildOutcome(run);
    }
  }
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
    if (inWindow && !incomingIds.has(run.id) && !isPendingRun(run)) continue;
    byId.set(run.id, run);
  }

  for (const run of incoming) {
    const prev = byId.get(run.id);
    if (
      prev &&
      !isPendingRun(prev) &&
      isPendingRun(run) &&
      !isLaterAttempt(prev, run)
    ) {
      continue;
    }
    byId.set(run.id, run);
  }

  return [...byId.values()].sort(
    (a, b) => Date.parse(runTimestamp(b)) - Date.parse(runTimestamp(a)),
  );
}

function useLiveTick(enabled: boolean) {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setTick((n) => n + 1), 1_000);
    return () => clearInterval(id);
  }, [enabled]);
}

function formatCompactDuration(startIso: string, endIsoOrMs: string | number) {
  const start = Date.parse(startIso);
  const end =
    typeof endIsoOrMs === "number" ? endIsoOrMs : Date.parse(endIsoOrMs);
  if (Number.isNaN(start) || Number.isNaN(end)) return "";

  const sec = Math.max(0, Math.round((end - start) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts: string[] = [];

  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (s > 0 && h === 0) parts.push(`${s}s`);
  if (parts.length === 0) return "0s";

  return parts.join(" ");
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
  const startedAt = run.run_started_at || run.created_at;
  const pending = isPendingRun(run);
  const isToday = daysAgo(runTimestamp(run)) === 0;
  useLiveTick(pending);
  const duration = formatCompactDuration(
    startedAt,
    pending ? Date.now() : run.updated_at,
  );
  const repo = run.repo ?? "";
  const slash = repo.indexOf("/");
  const repoOwner = slash === -1 ? "" : repo.slice(0, slash);
  const repoName = repo.slice(slash + 1);

  return (
    <LinkCard
      href={run.html_url}
      paddingSize="s"
      className={cn(shared.appCard, S.runCard)}
      onClick={() => window.statsSDK?.report("run_open")}
    >
      <div className={S.runCardTop}>
        <span className={S.runRepo}>
          {repoOwner && `${repoOwner}/`}
          <span className={S.runRepoName}>{repoName}</span>
        </span>
        <RunStatusBadge run={run} />
      </div>
      <div className={S.runTitle}>{run.display_title || run.name}</div>
      <CardDescription className={S.runCardDescription}>
        <b>
          {[
            run.display_title && run.name !== run.display_title && run.name,
            run.head_branch,
          ]
            .filter(Boolean)
            .join(" · ")}
        </b>
        <Gap/>
        {pending &&
          (run.status === "in_progress" ? (
            <TextShimmer as="span">{duration}</TextShimmer>
          ) : (
            duration
          ))}
        {!pending && isToday && (
          <>
            <DateTime value={startedAt} format="fromNow" />
            {duration && ` · ${duration}`}
          </>
        )}
        {!pending && !isToday && (
          <>
            <DateTime value={startedAt} format="HH:mm" />
            {duration && ` · ${duration}`}
          </>
        )}
      </CardDescription>
    </LinkCard>
  );
}

export default function RunsFeed() {
  const { subscriptions, loading: subsLoading } = useSubscriptions();
  const [runs, setRuns] = useState<WorkflowRun[]>(() => runsCache);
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
        publishRuns([]);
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
        const prev = runsCache;
        const incomingIds = new Set(data.map((run) => run.id));
        const stalePending = prev.flatMap((run) => {
          if (!isPendingRun(run) || incomingIds.has(run.id)) return [];
          const repo = run.repo || repoFromHtmlUrl(run.html_url);
          return repo ? [{ id: run.id, repo }] : [];
        });
        let incoming = data;
        let nextPrev = prev;
        if (stalePending.length > 0) {
          try {
            const { runs, notFound } = await lookupWorkflowRuns(
              stalePending.slice(0, 30),
            );
            incoming = [...data, ...runs];
            if (notFound.length > 0) {
              const drop = new Set(notFound);
              nextPrev = prev.filter((run) => !drop.has(run.id));
            }
          } catch (lookupError) {
            console.error("Failed to refresh pending runs:", lookupError);
          }
        }
        const next = mergeRuns(incoming, nextPrev, since);
        if (!initialSyncDone || !silent) {
          for (const run of next) rememberBuildOutcome(run);
        } else {
          notifyRunTransitions(prev, next);
        }
        initialSyncDone = true;
        enableLiveBuildSounds();
        publishRuns(next);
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
    const onChange = (next: WorkflowRun[]) => setRuns(next);
    runListeners.add(onChange);
    setRuns(runsCache);
    return () => {
      runListeners.delete(onChange);
    };
  }, []);

  useEffect(() => {
    refreshImpl = (silent?: boolean) => {
      void loadRuns(silent === true);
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
    window.statsSDK?.report("runs_load_more");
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
      const merged = mergeRuns(more, runsCache);
      publishRuns(merged);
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
    <div
      className={cn(S.runsFeed, loading && runs.length > 0 && S.isReloading)}
    >
      {error && <AssistiveText variant="danger">{error}</AssistiveText>}

      {subsLoading && runs.length === 0 && (
        <LoadingState>Loading subscriptions...</LoadingState>
      )}

      {!subsLoading && !hasSubscriptions && (
        <AssistiveText>
          Subscribe to workflows to see their Actions runs.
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
                <div
                  className={cn(S.dayGroupSeparator, S.dayGroupSeparatorLeft)}
                />
                <span>{group.heading}</span>
                <div className={S.dayGroupSeparator} />
              </H3>
              <GridLayout colWidth={300}>
                {group.runs.map((run) => (
                  <RunCard key={run.id} run={run} />
                ))}
              </GridLayout>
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
