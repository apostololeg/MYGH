import { randomBytes } from "node:crypto";

import { createOAuthAppAuth } from "@octokit/auth-oauth-app";
import { Octokit } from "@octokit/rest";
import express from "express";

const router = express.Router();
const OAUTH_SCOPES = "repo,read:user,read:org,write:repo_hook";
const backendUrl =
  process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 3014}`;
const oauthRedirectUrl = `${backendUrl}/api/auth/github`;

const auth = createOAuthAppAuth({
  clientId: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
});

router.get("/github", async (req, res) => {
  const { code, state } = req.query;

  if (!code) {
    const oauthState = randomBytes(16).toString("hex");
    req.session.oauthState = oauthState;

    const params = new URLSearchParams({
      client_id: process.env.GITHUB_CLIENT_ID,
      scope: OAUTH_SCOPES,
      state: oauthState,
      redirect_uri: oauthRedirectUrl,
    });

    return req.session.save((err) => {
      if (err) {
        console.error("Session save error:", err);
        return res.status(500).json({ error: "Authentication failed" });
      }
      res.redirect(`https://github.com/login/oauth/authorize?${params}`);
    });
  }

  if (!state || state !== req.session.oauthState) {
    return res.status(400).json({ error: "Invalid OAuth state" });
  }

  delete req.session.oauthState;

  try {
    const { token } = await auth({
      type: "oauth-user",
      code: code.toString(),
      redirectUrl: oauthRedirectUrl,
    });

    const github = new Octokit({ auth: token });
    const { data: user } = await github.rest.users.getAuthenticated();

    req.session.user = {
      id: user.id,
      login: user.login,
      name: user.name,
      avatar_url: user.avatar_url,
      token,
    };

    const redirectTo = process.env.FRONTEND_URL || "/";

    req.session.save((err) => {
      if (err) {
        console.error("Session save error:", err);
        return res.status(500).json({ error: "Authentication failed" });
      }
      res.redirect(redirectTo);
    });
  } catch (error) {
    console.error("GitHub OAuth error:", error.message);
    res.status(500).json({ error: "Authentication failed" });
  }
});

router.get("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: "Logout failed" });
    }
    res.json({ success: true });
  });
});

router.get("/me", (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  const { token, ...user } = req.session.user;
  res.json({ user });
});

export default router;
