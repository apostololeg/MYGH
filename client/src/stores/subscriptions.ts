import { useState, useEffect, useCallback } from "react";

export interface Subscription {
  id: string;
  owner: string;
  repo: string;
  workflowId?: number;
  workflowName?: string;
  createdAt: number;
}

export type WorkflowRef = { id: number; name: string };

export function subscriptionId(
  owner: string,
  repo: string,
  workflowId?: number,
) {
  return `${owner}/${repo}${workflowId ? `/${workflowId}` : ""}`;
}

export function getSubscriptionState(
  subscriptions: Subscription[],
  owner: string,
  repo: string,
  workflows: WorkflowRef[] = [],
) {
  const repoSubs = subscriptions.filter(
    (s) => s.owner === owner && s.repo === repo,
  );
  const repoLevel = repoSubs.some((s) => !s.workflowId);
  const wfSubs = repoSubs.filter((s) => s.workflowId != null);

  const namesById = new Map<number, string>();
  for (const w of workflows) namesById.set(w.id, w.name);
  for (const s of wfSubs) {
    if (s.workflowId != null && s.workflowName)
      namesById.set(s.workflowId, s.workflowName);
  }

  const namedFromSubs = wfSubs.map((s) => ({
    id: s.workflowId as number,
    name: namesById.get(s.workflowId as number) || "",
  }));

  if (repoLevel) {
    return {
      allSubscribed: true,
      someSubscribed: false,
      subscribedWorkflows: workflows.length > 0 ? workflows : namedFromSubs,
    };
  }

  if (workflows.length > 0) {
    const subscribedIds = new Set(wfSubs.map((s) => s.workflowId));
    const named = workflows.filter((w) => subscribedIds.has(w.id));
    const all = named.length === workflows.length;
    return {
      allSubscribed: all,
      someSubscribed: !all && named.length > 0,
      subscribedWorkflows: named,
    };
  }

  return {
    allSubscribed: false,
    someSubscribed: wfSubs.length > 0,
    subscribedWorkflows: namedFromSubs,
  };
}

export function isWorkflowSubscribed(
  subscriptions: Subscription[],
  owner: string,
  repo: string,
  workflowId: number,
) {
  return subscriptions.some(
    (s) =>
      s.owner === owner &&
      s.repo === repo &&
      (!s.workflowId || s.workflowId === workflowId),
  );
}

export function useSubscriptions() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSubscriptions = useCallback(async () => {
    try {
      const response = await fetch("/api/subscriptions");
      if (response.ok) {
        const { subscriptions: subs } = await response.json();
        setSubscriptions(subs);
      }
    } catch (error) {
      console.error("Failed to load subscriptions:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubscriptions();
  }, [loadSubscriptions]);

  const subscribe = useCallback(
    async (
      owner: string,
      repo: string,
      workflowId?: number,
      workflowName?: string,
    ) => {
      window.statsSDK?.report(
        workflowId ? "workflow_subscribe" : "repo_subscribe",
      );
      const id = subscriptionId(owner, repo, workflowId);
      const optimistic: Subscription = {
        id,
        owner,
        repo,
        workflowId,
        workflowName,
        createdAt: Date.now(),
      };

      setSubscriptions((prev) =>
        prev.some((s) => s.id === id) ? prev : [...prev, optimistic],
      );

      try {
        const response = await fetch("/api/subscriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ owner, repo, workflowId, workflowName }),
        });

        if (!response.ok) {
          let message = "Failed to subscribe";
          try {
            const data = await response.json();
            if (data?.error) message = data.error;
          } catch {
            // keep default
          }
          throw new Error(message);
        }

        const { subscription } = await response.json();
        setSubscriptions((prev) =>
          prev.map((s) =>
            s.id === id ? { ...optimistic, ...subscription } : s,
          ),
        );
        return subscription;
      } catch (error) {
        console.error("Failed to subscribe:", error);
        setSubscriptions((prev) => prev.filter((s) => s.id !== id));
        throw error instanceof Error ? error : new Error("Failed to subscribe");
      }
    },
    [],
  );

  const unsubscribe = useCallback(async (id: string) => {
    let snapshot: Subscription[] = [];
    setSubscriptions((prev) => {
      snapshot = prev;
      return prev.filter((sub) => sub.id !== id);
    });

    try {
      const response = await fetch(
        `/api/subscriptions/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
        },
      );

      if (response.ok) {
        return true;
      }

      setSubscriptions(snapshot);
    } catch (error) {
      console.error("Failed to unsubscribe:", error);
      setSubscriptions(snapshot);
    }
    return false;
  }, []);

  const unsubscribeWorkflow = useCallback(
    async (
      owner: string,
      repo: string,
      workflow: WorkflowRef,
      allWorkflows: WorkflowRef[],
    ) => {
      window.statsSDK?.report("workflow_unsubscribe");
      const specificId = subscriptionId(owner, repo, workflow.id);
      const repoLevelId = subscriptionId(owner, repo);
      const others = allWorkflows.filter((w) => w.id !== workflow.id);

      let snapshot: Subscription[] = [];
      let hasRepoLevel = false;

      setSubscriptions((prev) => {
        snapshot = prev;
        hasRepoLevel = prev.some((s) => s.id === repoLevelId);
        if (hasRepoLevel) {
          const kept = prev.filter(
            (s) => s.id !== repoLevelId && s.id !== specificId,
          );
          const keptIds = new Set(kept.map((s) => s.id));
          const added: Subscription[] = others
            .filter((w) => !keptIds.has(subscriptionId(owner, repo, w.id)))
            .map((w) => ({
              id: subscriptionId(owner, repo, w.id),
              owner,
              repo,
              workflowId: w.id,
              workflowName: w.name,
              createdAt: Date.now(),
            }));
          return [...kept, ...added];
        }
        return prev.filter((s) => s.id !== specificId);
      });

      try {
        if (hasRepoLevel) {
          const del = await fetch(
            `/api/subscriptions/${encodeURIComponent(repoLevelId)}`,
            {
              method: "DELETE",
            },
          );
          if (!del.ok && del.status !== 404) {
            setSubscriptions(snapshot);
            return false;
          }
          await Promise.all(
            others.map((w) =>
              fetch("/api/subscriptions", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  owner,
                  repo,
                  workflowId: w.id,
                  workflowName: w.name,
                }),
              }),
            ),
          );
          return true;
        }

        const response = await fetch(
          `/api/subscriptions/${encodeURIComponent(specificId)}`,
          {
            method: "DELETE",
          },
        );
        if (response.ok || response.status === 404) {
          return true;
        }
        setSubscriptions(snapshot);
      } catch (error) {
        console.error("Failed to unsubscribe:", error);
        setSubscriptions(snapshot);
      }
      return false;
    },
    [],
  );

  return {
    subscriptions,
    loading,
    subscribe,
    unsubscribe,
    unsubscribeWorkflow,
    refresh: loadSubscriptions,
  };
}
