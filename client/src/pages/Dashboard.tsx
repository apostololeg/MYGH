import React, { useEffect, useMemo } from "react";
import { Button, Scroll } from "@homecode/ui";

import AppHeader from "../components/AppHeader";
import RepoList from "../components/RepoList/RepoList";
import RunsFeed, { useRunsRefresh } from "../components/RunsFeed/RunsFeed";
import { pushNotificationService } from "../services/pushNotifications";
import { websocketService } from "../services/websocket";
import { useAuth } from "../stores/auth";
import { selectedOwners, useOrgFilter } from "../stores/orgFilter";
import { useReposRefresh } from "../stores/repos";
import { useSubscriptions } from "../stores/subscriptions";
import shared from "../styles/shared.styl";
import { usePath } from "../utils/router";

import S from "./Dashboard.styl";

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

    const onWorkflowRun = (message: { type: string }) => {
      console.log("Workflow update:", message);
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
            className={S.dashboardRefresh}
            onClick={handleRefresh}
            loading={refreshLoading}
            disabled={refreshLoading}
          >
            Refresh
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
