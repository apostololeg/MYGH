import { useCallback, useEffect, useState } from "react";

import { fetchRepos, Repo } from "../services/github";

const STORAGE_KEY = "mygh:repos";

type ReposCache = Record<string, Repo[]>;

const listeners = new Set<() => void>();
let cache: ReposCache = load();
let loading = false;
const readyKeys = new Set<string>();
// Owner sets refetched since this page load. The cached list is shown at once,
// then refreshed in the background so new repos appear without a manual refresh.
const revalidatedKeys = new Set<string>();

function ownersKey(owners: string[]) {
  return [...owners].sort((a, b) => a.localeCompare(b)).join(",");
}

function isRepo(value: unknown): value is Repo {
  if (!value || typeof value !== "object") return false;
  const repo = value as Repo;
  return (
    typeof repo.id === "number" &&
    typeof repo.name === "string" &&
    typeof repo.full_name === "string" &&
    !!repo.owner &&
    typeof repo.owner.login === "string"
  );
}

function load(): ReposCache {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return {};

    const next: ReposCache = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (Array.isArray(value) && value.every(isRepo)) {
        next[key] = value;
      }
    }
    return next;
  } catch {
    return {};
  }
}

function notify() {
  listeners.forEach((fn) => fn());
}

function persist(next: ReposCache) {
  cache = next;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  notify();
}

function hasCached(key: string) {
  return Object.prototype.hasOwnProperty.call(cache, key);
}

async function fetchAndCache(owners: string[]) {
  if (owners.length === 0) return;

  const key = ownersKey(owners);
  revalidatedKeys.add(key);
  loading = true;
  notify();

  try {
    const repos = await fetchRepos(owners);
    persist({ ...cache, [key]: repos });
  } catch (error) {
    console.error("Failed to load repos:", error);
  } finally {
    readyKeys.add(key);
    loading = false;
    notify();
  }
}

function useStoreTick() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const onChange = () => setTick((n) => n + 1);
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);
}

export function useRepos(owners: string[]) {
  useStoreTick();
  const key = ownersKey(owners);
  const cached = hasCached(key);

  useEffect(() => {
    if (owners.length === 0 || revalidatedKeys.has(ownersKey(owners))) return;
    void fetchAndCache(owners);
  }, [key, owners]);

  return {
    repos: cached ? cache[key] : [],
    loading: owners.length > 0 && (loading || (!cached && !readyKeys.has(key))),
  };
}

export function applyRepoLatestRun(notice: {
  owner?: string;
  repo?: string;
  workflowName?: string;
  status?: string;
  conclusion?: string | null;
  event?: string;
  url?: string;
}) {
  if (!notice.owner || !notice.repo) return;

  const status =
    notice.status ||
    (notice.event === "started"
      ? "in_progress"
      : notice.event === "completed" || notice.event === "failed"
        ? "completed"
        : undefined);
  if (!status) return;

  const conclusion =
    notice.conclusion ??
    (notice.event === "completed"
      ? "success"
      : notice.event === "failed"
        ? "failure"
        : null);
  const updatedAt = new Date().toISOString();
  let changed = false;
  const next: ReposCache = {};

  for (const [key, repos] of Object.entries(cache)) {
    next[key] = repos.map((repo) => {
      if (repo.owner.login !== notice.owner || repo.name !== notice.repo) {
        return repo;
      }
      changed = true;
      return {
        ...repo,
        latestRun: {
          name: notice.workflowName || repo.latestRun?.name || "Workflow",
          status,
          conclusion,
          updatedAt,
          htmlUrl: notice.url || repo.latestRun?.htmlUrl || "",
        },
      };
    });
  }

  if (changed) persist(next);
}

export function useReposRefresh() {
  useStoreTick();

  const refresh = useCallback((owners: string[]) => {
    void fetchAndCache(owners);
  }, []);

  return {
    refresh,
    loading,
  };
}
