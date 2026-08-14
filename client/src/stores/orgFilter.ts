import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "mygh:org-filter";

export type OrgFilterState = {
  personal: boolean;
  orgs: string[];
};

const listeners = new Set<() => void>();
let state: OrgFilterState = load();

function load(): OrgFilterState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { personal: true, orgs: [] };
    }
    const parsed = JSON.parse(raw);
    return {
      personal: parsed.personal !== false,
      orgs: Array.isArray(parsed.orgs)
        ? parsed.orgs.filter((item: unknown) => typeof item === "string")
        : [],
    };
  } catch {
    return { personal: true, orgs: [] };
  }
}

function persist(next: OrgFilterState) {
  state = next;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((fn) => fn());
}

export function selectedOwners(userLogin: string): string[] {
  const owners: string[] = [];
  if (state.personal && userLogin) {
    owners.push(userLogin);
  }
  owners.push(...state.orgs);
  return owners;
}

export function useOrgFilter() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const onChange = () => setTick((n) => n + 1);
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  const setPersonal = useCallback((personal: boolean) => {
    window.statsSDK?.report("org_filter_personal");
    persist({ ...state, personal });
  }, []);

  const toggleOrg = useCallback((login: string) => {
    window.statsSDK?.report("org_filter_org");
    const has = state.orgs.includes(login);
    persist({
      ...state,
      orgs: has
        ? state.orgs.filter((org) => org !== login)
        : [...state.orgs, login],
    });
  }, []);

  return {
    personal: state.personal,
    orgs: state.orgs,
    setPersonal,
    toggleOrg,
  };
}
