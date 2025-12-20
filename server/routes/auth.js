import express from 'express';
import { createOAuthAppAuth } from '@octokit/auth-oauth-app';

const router = express.Router();

const auth = createOAuthAppAuth({
  clientId: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
});

router.get('/github', async (req, res) => {
  const { code } = req.query;

  if (!code) {
    const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${process.env.GITHUB_CLIENT_ID}&scope=repo,read:user`;
    return res.redirect(githubAuthUrl);
  }

  try {
    const { token } = await auth({
      type: 'oauth-user',
      code: code.toString(),
    });

    const octokit = (await import('@octokit/rest')).default;
    const github = new octokit.Octokit({ auth: token });

    const { data: user } = await github.rest.users.getAuthenticated();

    req.session.user = {
      id: user.id,
      login: user.login,
      name: user.name,
      avatar_url: user.avatar_url,
      token,
    };

    res.redirect('/');
  } catch (error) {
    console.error('GitHub OAuth error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
});

router.get('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.json({ success: true });
  });
});

router.get('/me', (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  res.json({ user: req.session.user });
});

export default router;

