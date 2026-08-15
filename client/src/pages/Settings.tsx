import AppHeader from "../components/AppHeader";
import { H2 } from "@homecode/ui";
import OrgPicker from "../components/OrgPicker/OrgPicker";
import PushNotifications from "../components/PushNotifications/PushNotifications";
import S from "./Settings.styl";
import cn from "classnames";
import shared from "../styles/shared.styl";

export default function Settings() {
  return (
    <div className={shared.dashboard}>
      <AppHeader />
      <main className={cn(shared.page, S.root)}>
        <H2 anchor={false}>Organizations</H2>
        <OrgPicker />
        <H2 anchor={false}>Notifications</H2>
        <PushNotifications />
      </main>
    </div>
  );
}
