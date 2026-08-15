import React from "react";
import { H2 } from "@homecode/ui";

import AppHeader from "../components/AppHeader";
import OrgPicker from "../components/OrgPicker/OrgPicker";
import PushNotifications from "../components/PushNotifications/PushNotifications";
import shared from "../styles/shared.styl";

export default function Settings() {
  return (
    <div className={shared.dashboard}>
      <AppHeader />
      <main className={shared.page}>
        <H2 anchor={false}>Organizations</H2>
        <OrgPicker />
        <H2 anchor={false}>Notifications</H2>
        <PushNotifications />
      </main>
    </div>
  );
}
