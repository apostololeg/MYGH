import React from "react";
import { H2 } from "@homecode/ui";

import AppHeader from "../components/AppHeader";
import OrgPicker from "../components/OrgPicker/OrgPicker";
import shared from "../styles/shared.styl";

export default function Settings() {
  return (
    <div className={shared.dashboard}>
      <AppHeader />
      <main className={shared.page}>
        <H2 anchor={false}>Organizations</H2>
        <OrgPicker />
      </main>
    </div>
  );
}
