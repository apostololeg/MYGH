import express from 'express';
import {
  savePushSubscription,
  getPushSubscription,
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
  const subscription = getPushSubscription(userId);
  res.json({ subscription });
});

router.delete('/subscription', (req, res) => {
  const userId = req.session.user.id;
  deletePushSubscription(userId);
  res.json({ success: true });
});

export default router;

