import React from "react";
import { H2 } from "@homecode/ui";

import AppHeader from "../components/AppHeader";
import OrgPicker from "../components/OrgPicker/OrgPicker";

export default function Settings() {
  return (
    <div className="dashboard">
      <AppHeader />
      <main className="page">
        <H2 anchor={false}>Organizations</H2>
        <OrgPicker />
      </main>
    </div>
  );
}
