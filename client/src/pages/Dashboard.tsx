import { Button, Scroll, Spinner } from "@homecode/ui";
import React, { useEffect, useMemo } from "react";
import RunsFeed, {
  applyWorkflowRunNotification,
  useRunsRefresh,
  type WorkflowRunNotice,
} from "../components/RunsFeed/RunsFeed";
import { selectedOwners, useOrgFilter } from "../stores/orgFilter";

import AppHeader from "../components/AppHeader";
import { RefreshCcw } from "lucide-react";
import RepoList from "../components/RepoList/RepoList";
import S from "./Dashboard.styl";
import { pushNotificationService } from "../services/pushNotifications";
import shared from "../styles/shared.styl";
import { useAuth } from "../stores/auth";
import { usePath } from "../utils/router";
import { applyRepoLatestRun, useReposRefresh } from "../stores/repos";
import { websocketService } from "../services/websocket";

function PanelScroll({ children }: { children: React.ReactNode }) {
  return (
    <Scroll
      y
      autoHide
      fadeSize="m"
      offset={{ y: { before: 10, after: 10 } }}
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

    const onWorkflowRun = (message: WorkflowRunNotice) => {
      console.log("Workflow update:", message);
      applyWorkflowRunNotification(message);
      applyRepoLatestRun(message);
      window.setTimeout(() => refreshRuns(true), 0);
    };
    const onPushMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.type !== "workflow_run") return;
      onWorkflowRun(data);
    };

    websocketService.on("workflow_run", onWorkflowRun);
    navigator.serviceWorker?.addEventListener("message", onPushMessage);

    return () => {
      websocketService.off("workflow_run", onWorkflowRun);
      navigator.serviceWorker?.removeEventListener("message", onPushMessage);
      websocketService.disconnect();
    };
  }, [refreshRuns]);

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
