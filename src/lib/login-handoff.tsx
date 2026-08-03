import { createContext, useContext, useState, type ReactNode } from "react";

export type HandoffPhase = "idle" | "cover" | "reveal";

type LoginHandoffContextValue = {
  phase: HandoffPhase;
  setPhase: (phase: HandoffPhase) => void;
};

const LoginHandoffContext = createContext<LoginHandoffContextValue | null>(null);

export function LoginHandoffProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<HandoffPhase>("idle");
  return (
    <LoginHandoffContext.Provider value={{ phase, setPhase }}>
      {children}
    </LoginHandoffContext.Provider>
  );
}

export function useLoginHandoff() {
  const ctx = useContext(LoginHandoffContext);
  if (!ctx) {
    throw new Error("useLoginHandoff must be used within a LoginHandoffProvider");
  }
  return ctx;
}
