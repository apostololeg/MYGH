import React from "react";
import ReactDOM from "react-dom/client";
import { ThemeProvider } from "@homecode/ui";

import "./styles/global.styl?global";
import App from "./App";
import "./services/analytics";
import "./services/pushInbox";
import { ACTIVE_COLOR, getThemeConfig } from "./theme";

const rootElement = document.getElementById("app-root");
if (!rootElement) {
  throw new Error("Root element not found");
}

ReactDOM.createRoot(rootElement).render(
  <ThemeProvider
    getThemeConfig={getThemeConfig}
    initialTheme="dark"
    initialActiveColor={ACTIVE_COLOR}
  >
    <App />
  </ThemeProvider>,
);
