import React from "react";
import { Button, Container, Icon } from "@homecode/ui";

import { useAuth } from "../stores/auth";
import shared from "../styles/shared.styl";

import S from "./Home.styl";

export default function Home() {
  const { login } = useAuth();

  return (
    <Container
      className={shared.hero}
      vertical
      alignItemsCenter
      justifyContentCenter
    >
      <img className={S.heroLogo} src="/logo.png" alt="MYGH logo" />
      <h1 className={S.heroTitle}>GitHub Actions Monitor</h1>
      <p className={S.heroSubtitle}>
        Sign in to see the latest GitHub Actions runs across your repositories
      </p>
      <Button
        variant="primary"
        size="l"
        round
        onClick={login}
        prefixElem={<Icon type="github" />}
      >
        Sign in with GitHub
      </Button>
    </Container>
  );
}
