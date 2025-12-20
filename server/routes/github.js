import express from 'express';

const router = express.Router();

router.use((req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
});

router.get('/repos', async (req, res) => {
  try {
    const octokit = (await import('@octokit/rest')).default;
    const github = new octokit.Octokit({ auth: req.session.user.token });

    const { data: repos } = await github.rest.repos.listForAuthenticatedUser({
      sort: 'updated',
      per_page: 100,
    });

    res.json({ repos });
  } catch (error) {
    console.error('GitHub API error:', error);
    res.status(500).json({ error: 'Failed to fetch repositories' });
  }
});

router.get('/repos/:owner/:repo/workflows', async (req, res) => {
  try {
    const { owner, repo } = req.params;
    const octokit = (await import('@octokit/rest')).default;
    const github = new octokit.Octokit({ auth: req.session.user.token });

    const { data: workflows } = await github.rest.actions.listWorkflowsForRepo({
      owner,
      repo,
    });

    res.json({ workflows: workflows.workflows });
  } catch (error) {
    console.error('GitHub API error:', error);
    res.status(500).json({ error: 'Failed to fetch workflows' });
  }
});

router.get('/repos/:owner/:repo/runs', async (req, res) => {
  try {
    const { owner, repo } = req.params;
    const { workflow_id } = req.query;
    const octokit = (await import('@octokit/rest')).default;
    const github = new octokit.Octokit({ auth: req.session.user.token });

    const params = {
      owner,
      repo,
      per_page: 20,
    };

    if (workflow_id) {
      params.workflow_id = parseInt(workflow_id);
    }

    const { data } = await github.rest.actions.listWorkflowRunsForRepo(params);

    res.json({ runs: data.workflow_runs });
  } catch (error) {
    console.error('GitHub API error:', error);
    res.status(500).json({ error: 'Failed to fetch workflow runs' });
  }
});

export default router;

