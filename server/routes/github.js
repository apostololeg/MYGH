import express from "express";

import {
  createGithubClient,
  fetchLatestRuns,
  fetchRunsByIds,
  listReposWithLatestRuns,
  listUserOrgs,
  parseOwners,
} from "../services/githubClient.js";
import { getSubscriptions } from "../services/subscriptionService.js";

const router = express.Router();

router.use((req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({ error: "Not authenticated" });
  }
  next();
});

router.get("/orgs", async (req, res) => {
  try {
    const github = createGithubClient(req.session.user.token);
    const result = await listUserOrgs(github);
    res.json({ ...result, oauthClientId: process.env.GITHUB_CLIENT_ID || null });
  } catch (error) {
    console.error("GitHub API error:", error.message);
    res.status(500).json({ error: "Failed to fetch organizations" });
  }
});

router.get("/repos", async (req, res) => {
  try {
    const github = createGithubClient(req.session.user.token);
    const owners = parseOwners(req.query.owners, req.session.user.login);
    const repos = await listReposWithLatestRuns(
      github,
      req.session.user.login,
      owners,
    );
    res.json({ repos });
  } catch (error) {
    console.error("GitHub API error:", error.message);
    res.status(500).json({ error: "Failed to fetch repositories" });
  }
});

router.get("/runs", async (req, res) => {
  try {
    const github = createGithubClient(req.session.user.token);
    const since =
      typeof req.query.since === "string" ? req.query.since : undefined;
    const before =
      typeof req.query.before === "string" ? req.query.before : undefined;
    const runs = await fetchLatestRuns(
      github,
      req.session.user.id,
      getSubscriptions(req.session.user.id),
      { since, before },
    );
    res.json({ runs });
  } catch (error) {
    console.error("GitHub API error:", error.message);
    res.status(500).json({ error: "Failed to fetch workflow runs" });
  }
});

router.post("/runs/lookup", async (req, res) => {
  try {
    const github = createGithubClient(req.session.user.token);
    const refs = Array.isArray(req.body?.refs) ? req.body.refs : [];
    const { runs, notFound } = await fetchRunsByIds(github, refs);
    res.json({ runs, notFound });
  } catch (error) {
    console.error("GitHub API error:", error.message);
    res.status(500).json({ error: "Failed to fetch workflow runs" });
  }
});

router.get("/repos/:owner/:repo/workflows", async (req, res) => {
  try {
    const { owner, repo } = req.params;
    const github = createGithubClient(req.session.user.token);

    const { data: workflows } = await github.rest.actions.listRepoWorkflows({
      owner,
      repo,
    });

    res.json({ workflows: workflows.workflows });
  } catch (error) {
    console.error("GitHub API error:", error.message);
    res.status(500).json({ error: "Failed to fetch workflows" });
  }
});

router.get("/repos/:owner/:repo/runs", async (req, res) => {
  try {
    const { owner, repo } = req.params;
    const { workflow_id } = req.query;
    const github = createGithubClient(req.session.user.token);

    const params = {
      owner,
      repo,
      per_page: 20,
    };

    const { data } = workflow_id
      ? await github.rest.actions.listWorkflowRuns({
          ...params,
          workflow_id: parseInt(workflow_id, 10),
        })
      : await github.rest.actions.listWorkflowRunsForRepo(params);

    res.json({ runs: data.workflow_runs });
  } catch (error) {
    console.error("GitHub API error:", error.message);
    res.status(500).json({ error: "Failed to fetch workflow runs" });
  }
});

export default router;
