import React from "react";
import { Button, Container, Icon } from "@homecode/ui";

import { useAuth } from "../stores/auth";

export default function Home() {
  const { login } = useAuth();

  return (
    <Container className="hero" vertical alignItemsCenter justifyContentCenter>
      <img className="hero-logo" src="/logo.png" alt="MYGH logo" />
      <h1 className="hero-title">GitHub Actions Monitor</h1>
      <p className="hero-subtitle">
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
