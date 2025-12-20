import express from 'express';
import crypto from 'crypto';
import { handleWebhookEvent } from '../services/githubWebhook.js';

const router = express.Router();

router.post('/github', express.raw({ type: 'application/json' }), (req, res) => {
  const signature = req.headers['x-hub-signature-256'];
  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;

  if (webhookSecret) {
    const hmac = crypto.createHmac('sha256', webhookSecret);
    const digest = 'sha256=' + hmac.update(req.body).digest('hex');

    if (signature !== digest) {
      console.error('Invalid webhook signature');
      return res.status(401).send('Invalid signature');
    }
  }

  const event = req.headers['x-github-event'];
  const payload = JSON.parse(req.body.toString());

  handleWebhookEvent(event, payload);

  res.status(200).send('OK');
});

export default router;

