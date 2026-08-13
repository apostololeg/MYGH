import React, { ReactNode } from "react";
import { AssistiveText, Button, H1, Icon } from "@homecode/ui";

import { useAuth } from "../stores/auth";
import { handleAppLinkClick, usePath } from "../utils/router";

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
    <header className="app-header">
      <div className="app-header-inner">
        <H1>
          <a href="/" onClick={handleAppLinkClick}>
            GitHub Actions Monitor
          </a>
        </H1>
        <nav className="dashboard-tabs-row" aria-label="Dashboard">
          {NAV.map((item) => {
            const active = isActivePath(item.href, path);

            return (
              <a
                key={item.href}
                href={item.href}
                className={active ? "app-nav-link is-active" : "app-nav-link"}
                {...(active && { "aria-current": "page" as const })}
                onClick={handleAppLinkClick}
              >
                {item.label}
              </a>
            );
          })}
          {extra}
        </nav>
        <div className="app-header-actions">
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
