import React, { useEffect, useState } from "react";
import { AssistiveText, Button, Checkbox } from "@homecode/ui";

import { fetchOrgs, Org } from "../../services/github";
import { useAuth } from "../../stores/auth";
import { useOrgFilter } from "../../stores/orgFilter";

import S from "./OrgPicker.styl";

export default function OrgPicker() {
  const { user, login } = useAuth();
  const {
    personal,
    orgs: selectedOrgs,
    setPersonal,
    toggleOrg,
  } = useOrgFilter();
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [hasOrgScope, setHasOrgScope] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const data = await fetchOrgs();
        if (cancelled) return;
        setOrgs(data.orgs);
        setHasOrgScope(data.hasOrgScope && !data.orgAccessError);
      } catch (error) {
        console.error("Failed to load organizations:", error);
        if (!cancelled) {
          setHasOrgScope(false);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const needsReauth = !loading && !hasOrgScope && orgs.length === 0;

  return (
    <section className={S.orgPicker}>
      <div className={S.orgPickerRow}>
        <Checkbox
          size="s"
          label={user?.login ? `Personal (${user.login})` : "Personal"}
          checked={personal}
          onChange={() => setPersonal(!personal)}
        />
        {orgs.map((org) => (
          <Checkbox
            key={org.login}
            size="s"
            label={org.login}
            checked={selectedOrgs.includes(org.login)}
            onChange={() => toggleOrg(org.login)}
          />
        ))}
      </div>

      {needsReauth && (
        <div className={S.orgPickerReauth}>
          <AssistiveText variant="danger">
            Organizations are not listed. Re-authorize the GitHub OAuth app with
            org access (approve it for your orgs). Callback:{" "}
            http://localhost:3014/api/auth/github
          </AssistiveText>
          <Button
            size="s"
            round
            variant="primary"
            type="button"
            onClick={() => {
              window.statsSDK?.report("github_reauth");
              login();
            }}
          >
            Re-authorize GitHub
          </Button>
        </div>
      )}

      {!loading && hasOrgScope && orgs.length === 0 && (
        <AssistiveText>No organizations found for this account.</AssistiveText>
      )}
    </section>
  );
}
