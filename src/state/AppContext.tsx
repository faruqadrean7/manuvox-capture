import { createContext, useContext, useState, type ReactNode } from "react";
import type { Identity } from "../gesture/identity";
import { loadIdentity } from "../gesture/identity";
import type { ContributorProfile, SamplesByLabel } from "../gesture/exporter";

interface AppState {
  identity: Identity | null;
  setIdentity: (id: Identity | null) => void;
  /** Profil + sessionId sesi aktif (di-set di SetupSession). */
  profile: ContributorProfile | null;
  setProfile: (p: ContributorProfile | null) => void;
  samples: SamplesByLabel;
  setSamples: (s: SamplesByLabel) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState<Identity | null>(() => loadIdentity());
  const [profile, setProfile] = useState<ContributorProfile | null>(null);
  const [samples, setSamples] = useState<SamplesByLabel>({});
  return (
    <Ctx.Provider
      value={{ identity, setIdentity, profile, setProfile, samples, setSamples }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp di luar AppProvider");
  return v;
}
