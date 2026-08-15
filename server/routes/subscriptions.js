import express from "express";
import {
  deleteRepoWebhook,
  ensureRepoWebhook,
  WebhookError,
} from "../services/repoWebhook.js";
import {
  addSubscription,
  getSubscription,
  getSubscriptions,
  removeSubscription,
  repoHasAnySubscriptions,
  userHasRepoSubscriptions,
} from "../services/subscriptionService.js";

const router = express.Router();

router.use((req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({ error: "Not authenticated" });
  }
  next();
});

router.get("/", (req, res) => {
  const userId = req.session.user.id;
  const subscriptions = getSubscriptions(userId);
  res.json({ subscriptions });
});

router.post("/", async (req, res) => {
  const userId = req.session.user.id;
  const { owner, repo, workflowId, workflowName } = req.body;

  if (!owner || !repo) {
    return res.status(400).json({ error: "owner and repo are required" });
  }

  const isFirstForUser = !userHasRepoSubscriptions(userId, owner, repo);

  if (isFirstForUser) {
    try {
      await ensureRepoWebhook(req.session.user.token, owner, repo);
    } catch (error) {
      console.error("Failed to ensure GitHub webhook:", error.message);
      const status = error instanceof WebhookError ? error.status : 500;
      return res.status(status).json({
        error:
          error instanceof WebhookError
            ? error.message
            : "Failed to create GitHub webhook",
      });
    }
  }

  const subscription = addSubscription(userId, {
    owner,
    repo,
    workflowId,
    workflowName,
  });
  res.json({ subscription });
});

router.delete("/:id", async (req, res) => {
  const userId = req.session.user.id;
  const id = decodeURIComponent(req.params.id);
  const existing = getSubscription(userId, id);

  const success = removeSubscription(userId, id);
  if (!success) {
    return res.status(404).json({ error: "Subscription not found" });
  }

  const userHasNone =
    existing &&
    !userHasRepoSubscriptions(userId, existing.owner, existing.repo);
  const repoHasNone =
    existing && !repoHasAnySubscriptions(existing.owner, existing.repo);

  if (userHasNone && repoHasNone) {
    try {
      await deleteRepoWebhook(
        req.session.user.token,
        existing.owner,
        existing.repo,
      );
    } catch (error) {
      console.error("Failed to delete GitHub webhook:", error.message);
    }
  }

  res.json({ success: true });
});

export default router;
