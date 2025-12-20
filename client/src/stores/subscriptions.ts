import { useState, useEffect, useCallback } from 'react';

export interface Subscription {
  id: string;
  owner: string;
  repo: string;
  workflowId?: number;
  createdAt: number;
}

export function useSubscriptions() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSubscriptions();
  }, []);

  async function loadSubscriptions() {
    try {
      const response = await fetch('/api/subscriptions');
      if (response.ok) {
        const { subscriptions: subs } = await response.json();
        setSubscriptions(subs);
      }
    } catch (error) {
      console.error('Failed to load subscriptions:', error);
    } finally {
      setLoading(false);
    }
  }

  const subscribe = useCallback(async (owner: string, repo: string, workflowId?: number) => {
    try {
      const response = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ owner, repo, workflowId }),
      });

      if (response.ok) {
        const { subscription } = await response.json();
        setSubscriptions((prev) => [...prev, subscription]);
        return subscription;
      }
    } catch (error) {
      console.error('Failed to subscribe:', error);
    }
  }, []);

  const unsubscribe = useCallback(async (id: string) => {
    try {
      const response = await fetch(`/api/subscriptions/${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setSubscriptions((prev) => prev.filter((sub) => sub.id !== id));
        return true;
      }
    } catch (error) {
      console.error('Failed to unsubscribe:', error);
    }
    return false;
  }, []);

  return {
    subscriptions,
    loading,
    subscribe,
    unsubscribe,
    refresh: loadSubscriptions,
  };
}

