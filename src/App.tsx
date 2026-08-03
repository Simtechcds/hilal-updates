import { useEffect, useState, type ReactNode } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LoginHandoffVeil } from "@/components/LoginHandoffVeil";
import { LoginHandoffProvider } from "@/lib/login-handoff";
import { isAuthed } from "@/lib/auth";
import Index from "./pages/Index";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";

const RequireAuth = ({ children }: { children: ReactNode }) => {
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    setAuthed(isAuthed());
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
          <LoginHandoffVeil />
        </ErrorBoundary>
      </LoginHandoffProvider>
    </BrowserRouter>
  </TooltipProvider>
);

export default App;
