import React from "react";
import { Container } from "@homecode/ui";

import LoadingState from "./components/LoadingState";
import Dashboard from "./pages/Dashboard";
import Home from "./pages/Home";
import Settings from "./pages/Settings";
import { useAuth } from "./stores/auth";
import shared from "./styles/shared.styl";
import { usePath } from "./utils/router";

function AuthenticatedApp() {
  const path = usePath();

  if (path === "/settings") {
    return <Settings />;
  }

  return <Dashboard />;
}

function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Container
        className={shared.hero}
        vertical
        alignItemsCenter
        justifyContentCenter
      >
        <LoadingState>Loading...</LoadingState>
      </Container>
    );
  }

  return user ? <AuthenticatedApp /> : <Home />;
}

export default App;
