import { Button, Scroll, Spinner } from "@homecode/ui";
import React, { useEffect, useMemo } from "react";
import RunsFeed, { useRunsRefresh } from "../components/RunsFeed/RunsFeed";
import { selectedOwners, useOrgFilter } from "../stores/orgFilter";

import AppHeader from "../components/AppHeader";
import { RefreshCcw } from "lucide-react";
import RepoList from "../components/RepoList/RepoList";
import S from "./Dashboard.styl";
import { pushNotificationService } from "../services/pushNotifications";
import shared from "../styles/shared.styl";
import { useAuth } from "../stores/auth";
import { usePath } from "../utils/router";
import { useReposRefresh } from "../stores/repos";
import { useSubscriptions } from "../stores/subscriptions";
import { playBuildOutcome } from "../services/buildSounds";
import { websocketService } from "../services/websocket";

function PanelScroll({ children }: { children: React.ReactNode }) {
  return (
    <Scroll
      y
      autoHide
      fadeSize="m"
      className={S.dashboardTabScroll}
      innerClassName={S.dashboardTabScrollInner}
    >
      {children}
    </Scroll>
  );
}

function DashboardPanel() {
  const path = usePath();

  if (path === "/repositories") {
    return (
      <PanelScroll>
        <RepoList />
      </PanelScroll>
    );
  }

  return (
    <PanelScroll>
      <RunsFeed />
    </PanelScroll>
  );
}

export default function Dashboard() {
  const path = usePath();
  const { user } = useAuth();
  const { personal, orgs } = useOrgFilter();
  const owners = useMemo(
    () => selectedOwners(user?.login || ""),
    [user?.login, personal, orgs],
  );
  const { refresh } = useSubscriptions();
  const { refresh: refreshRuns, loading: runsLoading } = useRunsRefresh();
  const { refresh: refreshRepos, loading: reposLoading } = useReposRefresh();
  const onRepositories = path === "/repositories";
  const refreshLoading = onRepositories ? reposLoading : runsLoading;

  function handleRefresh() {
    window.statsSDK?.report("runs_refresh");
    if (onRepositories) {
      refreshRepos(owners);
      return;
    }
    refreshRuns();
  }

  useEffect(() => {
    websocketService.connect();
    pushNotificationService.initialize();

    const onWorkflowRun = (message: {
      type: string;
      event?: string;
      runId?: number;
      status?: string;
      conclusion?: string | null;
    }) => {
      console.log("Workflow update:", message);
      if (message.runId != null) {
        playBuildOutcome(message);
      }
      refresh();
    };
    websocketService.on("workflow_run", onWorkflowRun);

    return () => {
      websocketService.off("workflow_run", onWorkflowRun);
      websocketService.disconnect();
    };
  }, [refresh]);

  return (
    <div className={shared.dashboard}>
      <AppHeader
        extra={
          <Button
            type="button"
            size="s"
            round
            square
            className={S.dashboardRefresh}
            onClick={handleRefresh}
            disabled={refreshLoading}
          >
            {refreshLoading ? <Spinner /> : <RefreshCcw size={16} />}
          </Button>
        }
      />

      <main className={shared.page}>
        <div className={S.dashboardTabs}>
          <DashboardPanel />
        </div>
      </main>
    </div>
  );
}
