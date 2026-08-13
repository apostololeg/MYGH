import {
  AssistiveText,
  Button,
  Card,
  CardHeader,
  Chip,
  DateTime,
  Dialogue,
  Flex,
  Icon,
  Tooltip,
} from "@homecode/ui";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Repo, Workflow, fetchWorkflows } from "../../services/github";
import {
  getSubscriptionState,
  isWorkflowSubscribed,
  useSubscriptions,
} from "../../stores/subscriptions";
import { selectedOwners, useOrgFilter } from "../../stores/orgFilter";

import FoldedLine from "../FoldedLine/FoldedLine";
import LoadingState from "../LoadingState";
import RunStatusBadge from "../RunStatusBadge/RunStatusBadge";
import { useAuth } from "../../stores/auth";
import { useRepos } from "../../stores/repos";

function repoKey(owner: string, repo: string) {
  return `${owner}/${repo}`;
}

function lastRunMs(repo: Repo) {
  if (!repo.latestRun?.updatedAt) return 0;
  return Date.parse(repo.latestRun.updatedAt);
}

function groupReposByOrg(repos: Repo[]) {
  const byOrg = new Map<string, Repo[]>();
  for (const repo of repos) {
    const org = repo.owner.login;
    const list = byOrg.get(org);
    if (list) list.push(repo);
    else byOrg.set(org, [repo]);
  }

  return [...byOrg.entries()]
    .map(([org, items]) => {
      const sorted = [...items].sort((a, b) => lastRunMs(b) - lastRunMs(a));
      return { org, repos: sorted, latestMs: lastRunMs(sorted[0]) };
    })
    .sort((a, b) => b.latestMs - a.latestMs || a.org.localeCompare(b.org));
}

function SubscribeBadge({
  allSubscribed,
  someSubscribed,
  names,
  subscribedCount,
  totalCount,
}: {
  allSubscribed: boolean;
  someSubscribed: boolean;
  names: string[];
  subscribedCount: number;
  totalCount: number;
}) {
  if (!allSubscribed && !someSubscribed) return null;

  const total = totalCount || subscribedCount;
  const subscribed =
    allSubscribed && totalCount > 0 ? totalCount : subscribedCount;
  const label = total > 0 ? `Subscribed ${subscribed}/${total}` : "Subscribed";

  const badge = (
    <Chip size="s" selected className="repo-subscribe-badge">
      {label}
    </Chip>
  );

  if (names.length === 0) return badge;

  return (
    <Tooltip
      className="repo-subscribe-tooltip"
      content={
        <ul className="repo-subscribe-tooltip-list">
          {names.map((name, i) => (
            <li key={i}>{name}</li>
          ))}
        </ul>
      }
      direction="top"
    >
      {badge}
    </Tooltip>
  );
}

export default function RepoList() {
  const { user } = useAuth();
  const { personal, orgs } = useOrgFilter();
  const owners = useMemo(
    () => selectedOwners(user?.login || ""),
    [user?.login, personal, orgs],
  );
  const { repos, loading } = useRepos(owners);
  const [selectedRepo, setSelectedRepo] = useState<Repo | null>(null);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [workflowsByRepo, setWorkflowsByRepo] = useState<
    Record<string, Workflow[]>
  >({});
  const workflowsByRepoRef = useRef(workflowsByRepo);
  workflowsByRepoRef.current = workflowsByRepo;
  const { subscribe, subscriptions, unsubscribeWorkflow } = useSubscriptions();

  const groupedRepos = useMemo(() => groupReposByOrg(repos), [repos]);

  useEffect(() => {
    const subscribedKeys = new Set(
      subscriptions.map((s) => repoKey(s.owner, s.repo)),
    );
    const missing = repos.filter((repo) => {
      const key = repoKey(repo.owner.login, repo.name);
      return subscribedKeys.has(key) && !workflowsByRepoRef.current[key];
    });
    if (missing.length === 0) return;

    let cancelled = false;

    async function load() {
      const results = await Promise.all(
        missing.map(async (repo) => {
          const key = repoKey(repo.owner.login, repo.name);
          try {
            const data = await fetchWorkflows(repo.owner.login, repo.name);
            return [key, data] as const;
          } catch (error) {
            console.error("Failed to load workflows:", error);
            return null;
          }
        }),
      );
      if (cancelled) return;
      setWorkflowsByRepo((prev) => {
        const next = { ...prev };
        for (const entry of results) {
          if (entry) next[entry[0]] = entry[1];
        }
        return next;
      });
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [repos, subscriptions]);

  useEffect(() => {
    if (!selectedRepo) {
      setWorkflows([]);
      return;
    }

    const owner = selectedRepo.owner.login;
    const name = selectedRepo.name;
    let cancelled = false;
    setWorkflows([]);

    async function load() {
      try {
        const data = await fetchWorkflows(owner, name);
        if (cancelled) return;
        setWorkflows(data);
        setWorkflowsByRepo((prev) => ({
          ...prev,
          [repoKey(owner, name)]: data,
        }));
      } catch (error) {
        console.error("Failed to load workflows:", error);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [selectedRepo]);

  async function handleSubscribe(
    owner: string,
    repo: string,
    workflow?: Workflow,
  ) {
    await subscribe(owner, repo, workflow?.id, workflow?.name);
  }

  async function handleUnsubscribe(workflow: Workflow) {
    if (!selectedRepo) return;
    await unsubscribeWorkflow(
      selectedRepo.owner.login,
      selectedRepo.name,
      workflow,
      workflows,
    );
  }

  if (owners.length === 0) {
    return (
      <AssistiveText>
        Select personal repos or an organization to see repositories.
      </AssistiveText>
    );
  }

  if (loading) {
    return <LoadingState>Loading repositories...</LoadingState>;
  }

  if (repos.length === 0) {
    return (
      <AssistiveText>No repositories for the selected owners.</AssistiveText>
    );
  }

  const selectedState = selectedRepo
    ? getSubscriptionState(
        subscriptions,
        selectedRepo.owner.login,
        selectedRepo.name,
        workflows,
      )
    : null;

  return (
    <div className="repo-list">
      {groupedRepos.map((group) => (
        <FoldedLine
          key={group.org}
          className="org-group"
          contentScrolling={false}
          hideFoldButton
          trigger={(isFolded) => (
            <div className={`org-group-trigger${isFolded ? " is-folded" : ""}`}>
              <Icon type="chevronDown" size="s" className="org-group-caret" />
              {group.org}
            </div>
          )}
        >
          {group.repos.map((repo) => {
            const selected = selectedRepo?.id === repo.id;
            const latest = repo.latestRun;
            const cachedWorkflows =
              workflowsByRepo[repoKey(repo.owner.login, repo.name)] || [];
            const { allSubscribed, someSubscribed, subscribedWorkflows } =
              getSubscriptionState(
                subscriptions,
                repo.owner.login,
                repo.name,
                cachedWorkflows,
              );

            return (
              <Card
                key={repo.id}
                paddingSize="s"
                className={`app-card repo-card${selected ? " card-selected" : ""}`}
                onClick={() => setSelectedRepo(repo)}
              >
                <CardHeader
                  title={
                    <>
                      <span className="repo-card-name">{repo.full_name}</span>
                      {repo.private && (
                        <Icon
                          type="lock"
                          size="s"
                          className="repo-lock"
                          aria-label="Private"
                        />
                      )}
                      <SubscribeBadge
                        allSubscribed={allSubscribed}
                        someSubscribed={someSubscribed}
                        names={subscribedWorkflows
                          .map((w) => w.name)
                          .filter(Boolean)}
                        subscribedCount={subscribedWorkflows.length}
                        totalCount={cachedWorkflows.length}
                      />
                    </>
                  }
                />
                {latest && (
                  <div className="repo-latest-run">
                    <RunStatusBadge run={latest} />
                    <span className="repo-latest-name">{latest.name}</span>
                    <span className="repo-latest-date">
                      <DateTime value={latest.updatedAt} format="fromNow" />
                    </span>
                  </div>
                )}
                {!latest && <AssistiveText>No runs</AssistiveText>}
              </Card>
            );
          })}
        </FoldedLine>
      ))}

      {selectedRepo && selectedState && (
        <Dialogue
          open
          onOpenChange={(open) => {
            if (!open) setSelectedRepo(null);
          }}
          title={selectedRepo.full_name}
          footer={
            <Button
              variant="primary"
              round
              onClick={() =>
                handleSubscribe(selectedRepo.owner.login, selectedRepo.name)
              }
              disabled={selectedState.allSubscribed || workflows.length === 0}
            >
              Subscribe to all workflows
            </Button>
          }
          content={
            <div className="stack">
              {workflows.length === 0 ? (
                <LoadingState>Loading workflows...</LoadingState>
              ) : (
                workflows.map((workflow) => {
                  const subscribed =
                    selectedState.allSubscribed ||
                    isWorkflowSubscribed(
                      subscriptions,
                      selectedRepo.owner.login,
                      selectedRepo.name,
                      workflow.id,
                    );
                  return (
                    <Card
                      key={workflow.id}
                      paddingSize="s"
                      className="workflow-card"
                    >
                      <Flex justifyContent="space-between" alignItems="center">
                        <span>{workflow.name}</span>
                        {subscribed ? (
                          <Button
                            size="s"
                            round
                            variant="outlined"
                            onClick={() => handleUnsubscribe(workflow)}
                          >
                            Unsubscribe
                          </Button>
                        ) : (
                          <Button
                            size="s"
                            round
                            variant="primary"
                            onClick={() =>
                              handleSubscribe(
                                selectedRepo.owner.login,
                                selectedRepo.name,
                                workflow,
                              )
                            }
                          >
                            Subscribe
                          </Button>
                        )}
                      </Flex>
                    </Card>
                  );
                })
              )}
            </div>
          }
        />
      )}
    </div>
  );
}
