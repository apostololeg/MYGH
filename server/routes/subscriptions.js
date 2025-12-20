import express from 'express';
import { getSubscriptions, addSubscription, removeSubscription } from '../services/subscriptionService.js';

const router = express.Router();

router.use((req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
});

router.get('/', (req, res) => {
  const userId = req.session.user.id;
  const subscriptions = getSubscriptions(userId);
  res.json({ subscriptions });
});

router.post('/', (req, res) => {
  const userId = req.session.user.id;
  const { owner, repo, workflowId } = req.body;

  if (!owner || !repo) {
    return res.status(400).json({ error: 'owner and repo are required' });
  }

  const subscription = addSubscription(userId, { owner, repo, workflowId });
  res.json({ subscription });
});

router.delete('/:id', (req, res) => {
  const userId = req.session.user.id;
  const { id } = req.params;

  const success = removeSubscription(userId, id);
  if (!success) {
    return res.status(404).json({ error: 'Subscription not found' });
  }

  res.json({ success: true });
});

export default router;

