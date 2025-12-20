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
  status: string;
  conclusion: string | null;
  workflow_id: number;
  html_url: string;
  created_at: string;
  updated_at: string;
}

export async function fetchRepos(): Promise<Repo[]> {
  const response = await fetch('/api/github/repos');
  if (!response.ok) {
    throw new Error('Failed to fetch repositories');
  }
  const { repos } = await response.json();
  return repos;
}

export async function fetchWorkflows(owner: string, repo: string): Promise<Workflow[]> {
  const response = await fetch(`/api/github/repos/${owner}/${repo}/workflows`);
  if (!response.ok) {
    throw new Error('Failed to fetch workflows');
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
    params.append('workflow_id', workflowId.toString());
  }
  const response = await fetch(
    `/api/github/repos/${owner}/${repo}/runs?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error('Failed to fetch workflow runs');
  }
  const { runs } = await response.json();
  return runs;
}

