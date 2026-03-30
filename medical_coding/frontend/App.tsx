import { useState } from "react";
import { AuthProvider, useAuth } from "./lib/auth";
import LoginPage from "./components/LoginPage";
import Dashboard from "./components/Dashboard";
import AuditDetail from "./components/AuditDetail";
import { Loader2 } from "lucide-react";

export type View = { page: "dashboard" } | { page: "detail"; auditId: string };

function AppContent() {
  const { user, loading } = useAuth();
  const [view, setView] = useState<View>({ page: "dashboard" });

  const navigate = (v: View) => setView(v);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Loading...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-100">
      {view.page === "dashboard" && <Dashboard navigate={navigate} />}
      {view.page === "detail" && (
        <AuditDetail auditId={view.auditId} navigate={navigate} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
