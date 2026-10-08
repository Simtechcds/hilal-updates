import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LoginHandoffVeil } from "@/components/LoginHandoffVeil";
import { LoginHandoffProvider } from "@/lib/login-handoff";
import { isAuthed, subscribeAuth } from "@/lib/auth";

const Login = lazy(() => import("./pages/Login"));
const Index = lazy(() => import("./pages/Index"));
const NotFound = lazy(() => import("./pages/NotFound"));

const RouteFallback = () => (
  <div
    className="min-h-screen w-full"
    style={{
      background:
        "linear-gradient(165deg, rgba(6,26,16,0.92) 0%, rgba(8,36,22,0.96) 45%, rgba(4,18,11,1) 100%)",
    }}
    aria-busy
    aria-label="Loading"
  />
);

const RequireAuth = ({ children }: { children: ReactNode }) => {
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    const sync = () => setAuthed(isAuthed());
    sync();
    return subscribeAuth(sync);
  }, []);

  if (authed === null) return null;
  if (!authed) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const App = () => (
  <TooltipProvider>
    <Sonner />
    <BrowserRouter>
      <LoginHandoffProvider>
        <ErrorBoundary>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route
                path="/"
                element={
                  <RequireAuth>
                    <Index />
                  </RequireAuth>
                }
              />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <LoginHandoffVeil />
        </ErrorBoundary>
      </LoginHandoffProvider>
    </BrowserRouter>
  </TooltipProvider>
);

export default App;
