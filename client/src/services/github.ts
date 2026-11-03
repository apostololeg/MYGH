export interface LatestRun {
  name: string;
  status: string;
  conclusion: string | null;
  updatedAt: string;
  htmlUrl: string;
}

export interface Repo {
  id: number;
  name: string;
  full_name: string;
  owner: {
    login: string;
    avatar_url: string;
  };
  private: boolean;
  updated_at: string;
  latestRun: LatestRun | null;
}

export interface Org {
  login: string;
  avatar_url: string;
}

export interface OrgsResponse {
  orgs: Org[];
  scopes: string;
  hasOrgScope: boolean;
  orgAccessError?: string;
  oauthClientId?: string | null;
}

export interface Workflow {
  id: number;
  name: string;
  path: string;
  state: string;
  created_at: string;
  updated_at: string;
}

export interface WorkflowRun {
  id: number;
  name: string;
  display_title?: string;
  status: string;
  conclusion: string | null;
  html_url: string;
  repo: string;
  created_at: string;
  updated_at: string;
  run_started_at?: string;
  run_attempt?: number;
  head_branch?: string;
}

function ownersQuery(owners: string[]) {
  const params = new URLSearchParams();
  params.set("owners", owners.join(","));
  return `?${params.toString()}`;
}

export async function fetchOrgs(): Promise<OrgsResponse> {
  const response = await fetch("/api/github/orgs");
  if (!response.ok) {
    throw new Error("Failed to fetch organizations");
  }
  return response.json();
}

export async function fetchRepos(owners: string[]): Promise<Repo[]> {
  const response = await fetch(`/api/github/repos${ownersQuery(owners)}`);
  if (!response.ok) {
    throw new Error("Failed to fetch repositories");
  }
  const { repos } = await response.json();
  return repos;
}

export async function fetchLatestRuns(opts?: {
  since?: string;
  before?: string;
}): Promise<WorkflowRun[]> {
  const params = new URLSearchParams();
  if (opts?.since) params.set("since", opts.since);
  if (opts?.before) params.set("before", opts.before);
  const query = params.toString();
  const response = await fetch(`/api/github/runs${query ? `?${query}` : ""}`);
  if (!response.ok) {
    throw new Error("Failed to fetch workflow runs");
  }
  const { runs } = await response.json();
  return runs;
}

export async function lookupWorkflowRuns(
  refs: { id: number; repo: string }[],
): Promise<{ runs: WorkflowRun[]; notFound: number[] }> {
  const response = await fetch("/api/github/runs/lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refs }),
  });
  if (!response.ok) {
    throw new Error("Failed to look up workflow runs");
  }
  const { runs, notFound } = await response.json();
  return {
    runs: Array.isArray(runs) ? runs : [],
    notFound: Array.isArray(notFound) ? notFound : [],
  };
}

export async function fetchWorkflows(
  owner: string,
  repo: string,
): Promise<Workflow[]> {
  const response = await fetch(`/api/github/repos/${owner}/${repo}/workflows`);
  if (!response.ok) {
    throw new Error("Failed to fetch workflows");
  }
  const { workflows } = await response.json();
  return workflows;
}

export async function fetchWorkflowRuns(
  owner: string,
  repo: string,
  workflowId?: number,
): Promise<WorkflowRun[]> {
  const params = new URLSearchParams();
  if (workflowId) {
    params.append("workflow_id", workflowId.toString());
  }
  const response = await fetch(
    `/api/github/repos/${owner}/${repo}/runs?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error("Failed to fetch workflow runs");
  }
  const { runs } = await response.json();
  return runs;
}
