import { Octokit } from "@octokit/rest";

const CACHE_TTL_MS = 45_000;
const RUNS_PER_PAGE = 100;
const MAX_PAGES_INITIAL = 3;
const MAX_PAGES_BEFORE = 1;
const CONCURRENCY = 6;
const MAX_RUN_REPOS = 50;
const RETRY_ATTEMPTS = 3;
const RETRY_BASE_MS = 250;
const RETRYABLE_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
]);
const RETRYABLE_STATUS = new Set([502, 503, 504]);

const runsCache = new Map();

function isRetryable(error) {
  if (RETRYABLE_STATUS.has(error.status)) return true;
  const code = error.code || error.cause?.code;
  if (RETRYABLE_CODES.has(code)) return true;
  const message = String(error.message || "");
  return /fetch failed|ECONNRESET|ETIMEDOUT/i.test(message);
}

async function withRetry(fn) {
  let lastError;
  for (let attempt = 0; attempt < RETRY_ATTEMPTS; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isRetryable(error) || attempt === RETRY_ATTEMPTS - 1) {
        throw error;
      }
      await new Promise((resolve) => {
        setTimeout(resolve, RETRY_BASE_MS * 2 ** attempt);
      });
    }
  }
  throw lastError;
}

export function createGithubClient(token) {
  const github = new Octokit({ auth: token });
  github.hook.wrap("request", (request, options) =>
    withRetry(() => request(options)),
  );
  return github;
}

export function parseOwners(raw, fallbackLogin) {
  if (raw == null) {
    return fallbackLogin ? [fallbackLogin] : [];
  }
  const list = String(raw)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return [...new Set(list)];
}

export async function listUserOrgs(github) {
  try {
    const first = await github.rest.orgs.listForAuthenticatedUser({
      per_page: 100,
    });
    const scopes = String(first.headers["x-oauth-scopes"] || "");
    const hasOrgScope = scopes
      .split(",")
      .map((item) => item.trim())
      .includes("read:org");

    const pages = await github.paginate(
      github.rest.orgs.listForAuthenticatedUser,
      {
        per_page: 100,
      },
    );

    return {
      orgs: pages.map((org) => ({
        login: org.login,
        avatar_url: org.avatar_url,
      })),
      scopes,
      hasOrgScope,
    };
  } catch (error) {
    if (error.status === 403 || error.status === 401) {
      return {
        orgs: [],
        scopes: "",
        hasOrgScope: false,
        orgAccessError: "missing_org_scope",
      };
    }
    throw error;
  }
}

export async function listSelectedRepos(github, userLogin, owners) {
  const uniqueOwners = [
    ...new Set(owners.map((item) => item.trim()).filter(Boolean)),
  ];
  if (uniqueOwners.length === 0) {
    return [];
  }

  const userLower = (userLogin || "").toLowerCase();
  const includePersonal = uniqueOwners.some(
    (item) => item.toLowerCase() === userLower,
  );
  const orgLogins = uniqueOwners.filter(
    (item) => item.toLowerCase() !== userLower,
  );

  const batches = [];
  if (includePersonal) {
    batches.push(
      github.paginate(github.rest.repos.listForAuthenticatedUser, {
        affiliation: "owner",
        sort: "pushed",
        per_page: 100,
      }),
    );
  }
  for (const org of orgLogins) {
    batches.push(listOrgRepos(github, org));
  }

  const settled = await Promise.allSettled(batches);
  const nested = settled.map((result, index) => {
    if (result.status === "fulfilled") return result.value;
    const label =
      includePersonal && index === 0
        ? userLogin
        : orgLogins[index - (includePersonal ? 1 : 0)];
    console.error(`Failed to list repos for ${label}:`, result.reason?.message);
    return [];
  });
  const seen = new Set();
  const repos = [];

  for (const repo of nested.flat()) {
    if (repo.archived || isEmptyRepo(repo)) continue;
    if (seen.has(repo.id)) continue;
    seen.add(repo.id);
    repos.push(repo);
  }

  return repos;
}

// GitHub computes `size` lazily, so a freshly created repo can report 0 for a
// while after its first pushes. Only treat it as empty if it was never pushed.
function isEmptyRepo(repo) {
  if (repo.size !== 0) return false;
  const created = Date.parse(repo.created_at);
  const pushed = Date.parse(repo.pushed_at);
  if (Number.isNaN(created) || Number.isNaN(pushed)) return true;
  return pushed - created < 60_000;
}

export async function listReposWithLatestRuns(github, userLogin, owners) {
  const repos = await listSelectedRepos(github, userLogin, owners);
  const summaries = repos.map((repo) => toRepoSummary(repo, null));

  await mapPool(summaries, CONCURRENCY, async (summary) => {
    try {
      const { data } = await github.rest.actions.listWorkflowRunsForRepo({
        owner: summary.owner.login,
        repo: summary.name,
        per_page: 1,
      });
      const run = data.workflow_runs?.[0];
      summary.latestRun = run ? toLatestRun(run) : null;
    } catch (error) {
      if (error.status !== 404) {
        console.error(
          `Failed to fetch latest run for ${summary.full_name}:`,
          error.message,
        );
      }
      summary.latestRun = null;
    }
  });

  return summaries;
}

function toWorkflowId(id) {
  if (id == null || id === "") return null;
  const n = Number(id);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function subscriptionTargets(subscriptions) {
  const byRepo = new Map();

  for (const sub of subscriptions || []) {
    const owner = sub.owner?.trim();
    const repo = sub.repo?.trim();
    if (!owner || !repo) continue;

    const key = `${owner}/${repo}`.toLowerCase();
    const existing = byRepo.get(key);
    const workflowId = toWorkflowId(sub.workflowId);
    const workflowName = (sub.workflowName || "").trim().toLowerCase();

    if (!workflowId) {
      byRepo.set(key, {
        owner,
        repo,
        workflowIds: null,
        workflowNames: new Set(),
      });
      continue;
    }

    if (existing && existing.workflowIds == null) continue;

    if (!existing) {
      const names = new Set();
      if (workflowName) names.add(workflowName);
      byRepo.set(key, {
        owner,
        repo,
        workflowIds: new Set([workflowId]),
        workflowNames: names,
      });
    } else {
      existing.workflowIds.add(workflowId);
      if (workflowName) existing.workflowNames.add(workflowName);
    }
  }

  return [...byRepo.values()].slice(0, MAX_RUN_REPOS);
}

function runMatchesTarget(run, target) {
  if (!target.workflowIds) return true;
  const id = toWorkflowId(
    run.workflow_id ?? run.workflowId ?? run.workflow?.id,
  );
  if (id != null && target.workflowIds.has(id)) return true;
  const name = (run.name || "").trim().toLowerCase();
  return Boolean(name) && target.workflowNames.has(name);
}

function subscribedRunsCacheKey(userId, targets, range) {
  const sig = targets
    .map((target) => {
      const workflows = target.workflowIds
        ? [...target.workflowIds].sort((a, b) => a - b).join(",")
        : "*";
      return `${target.owner}/${target.repo}:${workflows}`;
    })
    .sort()
    .join(";");
  return `${userId}:subs=${sig}:since=${range.since || ""}:before=${range.before || ""}`;
}

export async function fetchLatestRuns(
  github,
  userId,
  subscriptions,
  range = {},
) {
  const { since, before } = range;
  const targets = subscriptionTargets(subscriptions);
  if (targets.length === 0) {
    return [];
  }

  const cacheKey = subscribedRunsCacheKey(userId, targets, { since, before });
  const cached = runsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.runs;
  }

  const collected = [];

  await mapPool(targets, CONCURRENCY, async (target) => {
    const repo = {
      owner: { login: target.owner },
      name: target.repo,
      full_name: `${target.owner}/${target.repo}`,
    };
    try {
      const repoRuns = await collectRepoRuns(github, repo, { since, before });
      collected.push(
        ...repoRuns.filter((run) => runMatchesTarget(run, target)),
      );
    } catch (error) {
      if (error.status !== 404) {
        console.error(
          `Failed to fetch runs for ${repo.full_name}:`,
          error.message,
        );
      }
    }
  });

  collected.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

  runsCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    runs: collected,
  });

  return collected;
}

function parseRepoRef(fullName) {
  if (!fullName || typeof fullName !== "string") return null;
  const [owner, repo] = fullName.split("/");
  if (!owner || !repo) return null;
  return { owner, repo };
}

export async function fetchRunsByIds(github, refs = []) {
  const unique = new Map();
  for (const ref of refs) {
    const id = Number(ref?.id);
    const parsed = parseRepoRef(ref?.repo);
    if (!Number.isFinite(id) || id <= 0 || !parsed) continue;
    unique.set(`${parsed.owner}/${parsed.repo}/${id}`, { ...parsed, id });
  }

  const runs = [];
  const notFound = [];

  await mapPool([...unique.values()], CONCURRENCY, async (target) => {
    try {
      const { data } = await github.rest.actions.getWorkflowRun({
        owner: target.owner,
        repo: target.repo,
        run_id: target.id,
      });
      runs.push(toRunSummary(data));
    } catch (error) {
      if (error.status === 404) {
        notFound.push(target.id);
        return;
      }
      console.error(
        `Failed to fetch run ${target.owner}/${target.repo}/${target.id}:`,
        error.message,
      );
    }
  });

  return { runs, notFound };
}

async function collectRepoRuns(github, repo, { since, before }) {
  const collected = [];
  const sinceMs = since ? Date.parse(since) : NaN;
  const beforeMs = before ? Date.parse(before) : NaN;
  const maxPages = before ? MAX_PAGES_BEFORE : MAX_PAGES_INITIAL;

  for (let page = 1; page <= maxPages; page += 1) {
    const params = {
      owner: repo.owner.login,
      repo: repo.name,
      per_page: RUNS_PER_PAGE,
      page,
    };

    if (!Number.isNaN(beforeMs)) {
      params.created = `<=${new Date(beforeMs).toISOString().slice(0, 10)}`;
    } else if (!Number.isNaN(sinceMs)) {
      const from = new Date(sinceMs);
      from.setUTCDate(from.getUTCDate() - 1);
      params.created = `>=${from.toISOString().slice(0, 10)}`;
    }

    const { data } = await github.rest.actions.listWorkflowRunsForRepo(params);
    const batch = data.workflow_runs || [];
    if (batch.length === 0) break;

    let reachedPastSince = false;
    for (const run of batch) {
      const createdMs = Date.parse(run.created_at || run.createdAt);
      const updatedMs = Date.parse(
        run.updated_at || run.updatedAt || run.created_at || run.createdAt,
      );
      if (!Number.isNaN(beforeMs) && updatedMs >= beforeMs) continue;

      const inSinceWindow =
        Number.isNaN(sinceMs) || updatedMs >= sinceMs || createdMs >= sinceMs;
      if (!inSinceWindow) {
        reachedPastSince = true;
        continue;
      }

      collected.push(toRunSummary(run));
    }

    if (reachedPastSince) break;
    if (batch.length < RUNS_PER_PAGE) break;
  }

  return collected;
}

async function listOrgRepos(github, org) {
  try {
    return await github.paginate(github.rest.repos.listForOrg, {
      org,
      type: "all",
      sort: "pushed",
      per_page: 100,
    });
  } catch (error) {
    console.error(`Cannot list repos for org ${org}:`, error.message);
    return [];
  }
}

function toRepoSummary(repo, latestRun) {
  return {
    id: repo.id,
    name: repo.name,
    full_name: repo.full_name,
    owner: {
      login: repo.owner.login,
      avatar_url: repo.owner.avatar_url,
    },
    private: repo.private,
    updated_at: repo.updated_at,
    latestRun,
  };
}

function toLatestRun(run) {
  return {
    name: run.display_title || run.name,
    status: run.status,
    conclusion: run.conclusion,
    updatedAt: run.updated_at,
    htmlUrl: run.html_url,
  };
}

function mergeRepoCandidates(priority, rest, limit) {
  const seen = new Set();
  const out = [];

  for (const repo of [...priority, ...rest]) {
    const key = repo.full_name || `${repo.owner.login}/${repo.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(repo);
    if (out.length >= limit) break;
  }

  return out;
}

async function listRecentEventRepos(github, login) {
  if (!login) {
    return [];
  }

  try {
    const { data: events } =
      await github.rest.activity.listEventsForAuthenticatedUser({
        username: login,
        per_page: 100,
      });

    const seen = new Set();
    const repos = [];

    for (const event of events) {
      const fullName = event.repo?.name;
      if (!fullName || seen.has(fullName)) continue;
      const [owner, name] = fullName.split("/");
      if (!owner || !name) continue;
      seen.add(fullName);
      repos.push({
        owner: { login: owner },
        name,
        full_name: fullName,
      });
    }

    return repos;
  } catch (error) {
    console.error("Failed to fetch user events:", error.message);
    return [];
  }
}

function toRunSummary(run) {
  return {
    id: run.id,
    name: run.name,
    display_title: run.display_title || run.displayTitle,
    status: run.status,
    conclusion: run.conclusion,
    html_url: run.html_url || run.htmlUrl,
    repo: run.repository?.full_name || run.repository?.fullName,
    workflow_id: toWorkflowId(
      run.workflow_id ?? run.workflowId ?? run.workflow?.id,
    ),
    created_at: run.created_at || run.createdAt,
    updated_at: run.updated_at || run.updatedAt,
    run_started_at: run.run_started_at || run.runStartedAt,
    run_attempt: run.run_attempt ?? run.runAttempt,
    head_branch: run.head_branch || run.headBranch,
  };
}

async function mapPool(items, concurrency, fn) {
  if (items.length === 0) {
    return;
  }

  let index = 0;
  async function worker() {
    while (index < items.length) {
      const current = index++;
      await fn(items[current]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
}
