import express from "express";
import crypto from "crypto";
import { handleWebhookEvent } from "../services/githubWebhook.js";

const router = express.Router();

function isValidSignature(rawBody, secret, signature) {
  if (!signature || typeof signature !== "string") {
    return false;
  }

  const digest =
    "sha256=" +
    crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const expected = Buffer.from(digest);
  const received = Buffer.from(signature);
  if (expected.length !== received.length) {
    return false;
  }

  return crypto.timingSafeEqual(expected, received);
}

router.post(
  "/github",
  express.raw({ type: "application/json" }),
  (req, res) => {
    try {
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(req.body ?? "");
      const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;

      if (
        webhookSecret &&
        !isValidSignature(
          rawBody,
          webhookSecret,
          req.headers["x-hub-signature-256"],
        )
      ) {
        console.error("Invalid webhook signature");
        return res.status(401).send("Invalid signature");
      }

      const event = req.headers["x-github-event"];
      if (event === "ping") {
        return res.status(204).end();
      }

      const payload = JSON.parse(rawBody.toString());
      handleWebhookEvent(event, payload);
      return res.status(200).send("OK");
    } catch (error) {
      console.error("Webhook handler error:", error.message);
      return res.status(500).send("Webhook handler error");
    }
  },
);

export default router;
