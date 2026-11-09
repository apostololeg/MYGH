import express from 'express';
import {
  savePushSubscription,
  getPushSubscriptions,
} from '../services/pushNotification.js';
import { deletePushSubscription } from '../services/pushNotificationStorage.js';

const router = express.Router();

router.use((req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
});

router.post('/subscribe', (req, res) => {
  const userId = req.session.user.id;
  const subscription = req.body;

  if (!subscription.endpoint || !subscription.keys) {
    return res.status(400).json({ error: 'Invalid subscription' });
  }

  savePushSubscription(userId, subscription);
  res.json({ success: true });
});

router.get('/subscription', (req, res) => {
  const userId = req.session.user.id;
  const subscriptions = getPushSubscriptions(userId);
  res.json({ subscription: subscriptions.at(-1) || null, subscriptions });
});

router.delete('/subscription', (req, res) => {
  const userId = req.session.user.id;
  // Turning push off in one browser must not turn it off in the others.
  const endpoint =
    typeof req.body?.endpoint === 'string' ? req.body.endpoint : undefined;
  deletePushSubscription(userId, endpoint);
  res.json({ success: true });
});

export default router;
