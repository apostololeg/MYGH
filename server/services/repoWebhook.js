import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { createGithubClient } from "./githubClient.js";

const dataPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../data/repoWebhooks.json",
);

export class WebhookError extends Error {
  constructor(message, { status = 500, code } = {}) {
    super(message);
    this.name = "WebhookError";
    this.status = status;
    this.code = code;
  }
}

function repoKey(owner, repo) {
  return `${String(owner).trim()}/${String(repo).trim()}`.toLowerCase();
}

function loadHooks() {
  try {
    const parsed = JSON.parse(readFileSync(dataPath, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return new Map();
    }

    const map = new Map();
    for (const value of Object.values(parsed)) {
      const hookId = Number(value?.hookId);
      if (!value?.owner || !value?.repo || !Number.isFinite(hookId)) continue;
      map.set(repoKey(value.owner, value.repo), {
        owner: value.owner,
        repo: value.repo,
        hookId,
      });
    }
    return map;
  } catch {
    return new Map();
  }
}

const hooks = loadHooks();

function persist() {
  const obj = {};
  for (const [key, value] of hooks.entries()) {
    obj[key] = value;
  }
  mkdirSync(dirname(dataPath), { recursive: true });
  writeFileSync(dataPath, JSON.stringify(obj, null, 2));
}

export function getRepoWebhook(owner, repo) {
  return hooks.get(repoKey(owner, repo)) || null;
}

function saveRepoWebhook(owner, repo, hookId) {
  hooks.set(repoKey(owner, repo), {
    owner,
    repo,
    hookId: Number(hookId),
  });
  persist();
}

function clearRepoWebhook(owner, repo) {
  const success = hooks.delete(repoKey(owner, repo));
  if (success) persist();
  return success;
}

function normalizeUrl(url) {
  return String(url || "").replace(/\/$/, "");
}

function readWebhookConfig() {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  const base = normalizeUrl(process.env.BACKEND_URL);
  if (!secret || !base) {
    return null;
  }
  return {
    secret,
    url: `${base}/api/webhooks/github`,
  };
}

function requireWebhookConfig() {
  const config = readWebhookConfig();
  if (config) return config;

  const missing = [
    !process.env.GITHUB_WEBHOOK_SECRET && "GITHUB_WEBHOOK_SECRET",
    !process.env.BACKEND_URL && "BACKEND_URL",
  ].filter(Boolean);

  throw new WebhookError(
    `Cannot create GitHub webhook: missing ${missing.join(" and ")}.`,
    { status: 500, code: "WEBHOOK_CONFIG_MISSING" },
  );
}

function parseScopes(headers) {
  const raw = headerValue(headers, "x-oauth-scopes");
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function headerValue(headers, name) {
  if (!headers) return "";
  if (typeof headers.get === "function") {
    return headers.get(name) || headers.get(name.toLowerCase()) || "";
  }
  return headers[name] || headers[name.toLowerCase()] || "";
}

function hasHookScope(scopes) {
  return (
    scopes.includes("write:repo_hook") ||
    scopes.includes("admin:repo_hook") ||
    scopes.includes("repo")
  );
}

function toWebhookError(error, owner, repo) {
  const scopes = parseScopes(error.response?.headers || error.headers);
  if (
    (error.status === 401 || error.status === 403 || error.status === 404) &&
    scopes.length > 0 &&
    !hasHookScope(scopes)
  ) {
    return new WebhookError(
      "GitHub did not grant webhook access. Sign out and sign in again to allow MYGH to manage repository webhooks.",
      { status: 403, code: "WEBHOOK_SCOPE_MISSING" },
    );
  }

  if (error.status === 401 || error.status === 403 || error.status === 404) {
    return new WebhookError(
      `Could not create a webhook on ${owner}/${repo}. Sign out and sign in again if you just updated permissions, or make sure you have admin access on this repository.`,
      { status: error.status === 401 ? 401 : 403, code: "WEBHOOK_FORBIDDEN" },
    );
  }

  return new WebhookError(`Failed to create GitHub webhook: ${error.message}`, {
    status: 502,
    code: "WEBHOOK_CREATE_FAILED",
  });
}

async function findExistingHook(github, owner, repo, url) {
  const listed = await github.paginate(github.rest.repos.listWebhooks, {
    owner,
    repo,
    per_page: 100,
  });
  const target = normalizeUrl(url);
  return (
    listed.find((hook) => normalizeUrl(hook.config?.url) === target) || null
  );
}

export async function ensureRepoWebhook(token, owner, repo) {
  const stored = getRepoWebhook(owner, repo);
  if (stored) return stored.hookId;

  const { url, secret } = requireWebhookConfig();
  const github = createGithubClient(token);

  try {
    const existing = await findExistingHook(github, owner, repo, url);
    if (existing) {
      saveRepoWebhook(owner, repo, existing.id);
      return existing.id;
    }

    const { data } = await github.rest.repos.createWebhook({
      owner,
      repo,
      name: "web",
      config: {
        url,
        content_type: "json",
        secret,
      },
      events: ["workflow_run"],
      active: true,
    });

    saveRepoWebhook(owner, repo, data.id);
    return data.id;
  } catch (error) {
    if (error instanceof WebhookError) throw error;

    if (error.status === 422) {
      try {
        const existing = await findExistingHook(github, owner, repo, url);
        if (existing) {
          saveRepoWebhook(owner, repo, existing.id);
          return existing.id;
        }
      } catch {
        // fall through to the original create error
      }
    }

    throw toWebhookError(error, owner, repo);
  }
}

export async function deleteRepoWebhook(token, owner, repo) {
  const stored = getRepoWebhook(owner, repo);
  const config = readWebhookConfig();
  const github = createGithubClient(token);

  let hookId = stored?.hookId;
  if (!hookId && config) {
    try {
      const existing = await findExistingHook(github, owner, repo, config.url);
      hookId = existing?.id;
    } catch (error) {
      if (error.status === 404) {
        clearRepoWebhook(owner, repo);
        return;
      }
      throw error;
    }
  }

  if (!hookId) {
    clearRepoWebhook(owner, repo);
    return;
  }

  try {
    await github.rest.repos.deleteWebhook({
      owner,
      repo,
      hook_id: hookId,
    });
  } catch (error) {
    if (error.status !== 404) {
      throw error;
    }
  }

  clearRepoWebhook(owner, repo);
}
