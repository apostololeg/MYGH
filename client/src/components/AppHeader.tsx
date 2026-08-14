import React, { ReactNode } from "react";
import { AssistiveText, Button, H1, Icon } from "@homecode/ui";

import { useAuth } from "../stores/auth";
import { cn } from "../utils/cn";
import { handleAppLinkClick, usePath } from "../utils/router";

import S from "./AppHeader.styl";

const NAV = [
  { href: "/", label: "Actions" },
  { href: "/repositories", label: "Repositories" },
] as const;

function isActivePath(href: string, path: string) {
  return path === href;
}

type Props = {
  extra?: ReactNode;
};

export default function AppHeader({ extra }: Props) {
  const { user, logout } = useAuth();
  const path = usePath();

  return (
    <header className={S.appHeader}>
      <div className={S.appHeaderInner}>
        <H1>
          <a href="/" onClick={handleAppLinkClick}>
            GitHub Actions Monitor
          </a>
        </H1>
        <nav className={S.dashboardTabsRow} aria-label="Dashboard">
          {NAV.map((item) => {
            const active = isActivePath(item.href, path);

            return (
              <a
                key={item.href}
                href={item.href}
                className={cn(S.appNavLink, active && S.isActive)}
                {...(active && { "aria-current": "page" as const })}
                onClick={handleAppLinkClick}
              >
                {item.label}
              </a>
            );
          })}
          {extra}
        </nav>
        <div className={S.appHeaderActions}>
          {user?.login && (
            <AssistiveText>
              <a href="/settings" onClick={handleAppLinkClick}>
                {user.login}
              </a>
            </AssistiveText>
          )}
          <Button
            type="button"
            variant="text"
            square
            round
            aria-label="Logout"
            onClick={logout}
          >
            <Icon type="logout" />
          </Button>
        </div>
      </div>
    </header>
  );
}
