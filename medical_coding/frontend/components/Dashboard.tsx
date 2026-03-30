import { useEffect, useState } from "react";
import { Shield, TrendingUp, AlertTriangle, CheckCircle, Plus, ChevronRight, Loader2, LogOut } from "lucide-react";
import { useAuth } from "../lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import NewAuditForm from "./NewAuditForm";
import backend from "~backend/client";
import type { AuditSummary } from "~backend/audit/types";
import type { View } from "../App";

interface Props {
  navigate: (v: View) => void;
}

const statusConfig = {
  pending: { label: "Pending", className: "bg-slate-700 text-slate-300" },
  processing: { label: "Processing", className: "bg-blue-900 text-blue-300" },
  completed: { label: "Approved", className: "bg-emerald-900 text-emerald-300" },
  flagged: { label: "Flagged", className: "bg-red-900 text-red-300" },
};

export default function Dashboard({ navigate }: Props) {
  const { user, signOut } = useAuth();
  const [audits, setAudits] = useState<AuditSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const fetchAudits = async () => {
    try {
      const resp = await backend.audit.list();
      setAudits(resp.audits);
    } catch (e) {
      console.error("Failed to fetch audits", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAudits();
  }, []);

  const totalAudits = audits.length;
  const flaggedCases = audits.filter((a) => a.status === "flagged").length;
  const scored = audits.filter((a) => a.complianceScore !== null);
  const avgCompliance =
    scored.length > 0
      ? Math.round(scored.reduce((sum, a) => sum + (a.complianceScore ?? 0), 0) / scored.length)
      : 0;

  // Calculate total revenue impact from processed audits
  const totalRevenue = audits.reduce((sum, a) => {
    if (!a.estimatedRevenueImpact) return sum;
    const cleaned = a.estimatedRevenueImpact.replace(/[^0-9.\-+]/g, "");
    const val = parseFloat(cleaned);
    return isNaN(val) ? sum : sum + Math.abs(val);
  }, 0);
  const revenueDisplay = totalRevenue > 0 ? `$${totalRevenue.toLocaleString()}` : "—";

  return (
    <div className="min-h-screen bg-[#0f172a]">
      {/* Header */}
      <header className="border-b border-slate-800 bg-[#0f172a]/95 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white tracking-tight">
                CodePerfect <span className="text-blue-400">Auditor</span>
              </h1>
              <p className="text-xs text-slate-500 -mt-0.5">AI-Powered Revenue Integrity</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              onClick={() => setShowForm(true)}
              className="bg-blue-600 hover:bg-blue-500 text-white gap-2 shadow-lg shadow-blue-900/30"
            >
              <Plus className="w-4 h-4" />
              New Audit
            </Button>
            {/* User profile */}
            <div className="flex items-center gap-2 pl-3 border-l border-slate-700">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || ""}
                  className="w-8 h-8 rounded-full border-2 border-slate-700"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-blue-800 flex items-center justify-center text-xs font-bold text-white">
                  {user?.displayName?.[0] || "U"}
                </div>
              )}
              <button
                onClick={signOut}
                title="Sign out"
                className="p-1.5 text-slate-500 hover:text-red-400 transition-colors rounded-lg hover:bg-slate-800"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            icon={<Shield className="w-5 h-5 text-blue-400" />}
            label="Total Audits"
            value={totalAudits.toString()}
            sub="All time"
            accent="blue"
          />
          <StatCard
            icon={<AlertTriangle className="w-5 h-5 text-red-400" />}
            label="Flagged Cases"
            value={flaggedCases.toString()}
            sub="Require review"
            accent="red"
          />
          <StatCard
            icon={<CheckCircle className="w-5 h-5 text-emerald-400" />}
            label="Avg Compliance"
            value={scored.length > 0 ? `${avgCompliance}%` : "—"}
            sub="Across processed"
            accent="emerald"
          />
          <StatCard
            icon={<TrendingUp className="w-5 h-5 text-amber-400" />}
            label="Revenue Protected"
            value={revenueDisplay}
            sub="Potential impact"
            accent="amber"
          />
        </div>

        {/* Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
              Recent Audits
            </h2>
            <button
              onClick={fetchAudits}
              className="text-xs text-slate-500 hover:text-blue-400 transition-colors"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20 gap-3 text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Loading audits...</span>
            </div>
          ) : audits.length === 0 ? (
            <div className="text-center py-20">
              <Shield className="w-10 h-10 text-slate-700 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">No audits yet. Submit your first clinical note.</p>
              <Button
                onClick={() => setShowForm(true)}
                variant="outline"
                className="mt-4 border-slate-700 text-slate-400 hover:text-white hover:border-blue-500"
              >
                <Plus className="w-4 h-4 mr-2" />
                New Audit
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-800">
                    {["Patient", "Note Type", "Status", "Compliance", "Discrepancies", "Revenue Impact", ""].map(
                      (h) => (
                        <th
                          key={h}
                          className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider"
                        >
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {audits.map((audit, i) => {
                    const sc = statusConfig[audit.status];
                    return (
                      <tr
                        key={audit.id}
                        className={`border-b border-slate-800/50 hover:bg-slate-800/40 transition-colors cursor-pointer group ${
                          i % 2 === 0 ? "" : "bg-slate-900/50"
                        }`}
                        onClick={() => navigate({ page: "detail", auditId: audit.id })}
                      >
                        <td className="px-6 py-4">
                          <div className="font-medium text-slate-200 text-sm">{audit.patientName}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{audit.patientId}</div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-xs text-slate-400 capitalize">
                            {audit.noteType.replace("_", " ")}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <Badge className={`text-xs ${sc.className} border-0`}>{sc.label}</Badge>
                        </td>
                        <td className="px-6 py-4">
                          {audit.complianceScore !== null ? (
                            <CompliancePill score={audit.complianceScore} />
                          ) : (
                            <span className="text-slate-600 text-sm">—</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`text-sm font-semibold ${
                              audit.discrepancyCount > 0 ? "text-red-400" : "text-slate-500"
                            }`}
                          >
                            {audit.discrepancyCount > 0 ? audit.discrepancyCount : "—"}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`text-xs font-medium ${
                              audit.estimatedRevenueImpact?.startsWith("+")
                                ? "text-emerald-400"
                                : audit.estimatedRevenueImpact?.startsWith("-")
                                ? "text-red-400"
                                : "text-slate-500"
                            }`}
                          >
                            {audit.estimatedRevenueImpact ?? "—"}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-blue-400 transition-colors" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showForm && (
        <NewAuditForm
          onClose={() => setShowForm(false)}
          onSubmitted={(id) => {
            setShowForm(false);
            navigate({ page: "detail", auditId: id });
          }}
        />
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  accent: string;
}) {
  const borders: Record<string, string> = {
    blue: "border-blue-900/50 hover:border-blue-700/50",
    red: "border-red-900/50 hover:border-red-700/50",
    emerald: "border-emerald-900/50 hover:border-emerald-700/50",
    amber: "border-amber-900/50 hover:border-amber-700/50",
  };
  return (
    <div
      className={`bg-slate-900 border ${borders[accent]} rounded-xl p-5 transition-colors`}
    >
      <div className="flex items-center gap-2 mb-3">{icon}<span className="text-xs text-slate-500 uppercase tracking-wider">{label}</span></div>
      <div className="text-2xl font-bold text-white mb-1">{value}</div>
      <div className="text-xs text-slate-600">{sub}</div>
    </div>
  );
}

function CompliancePill({ score }: { score: number }) {
  const color =
    score >= 80 ? "text-emerald-400" : score >= 60 ? "text-amber-400" : "text-red-400";
  return <span className={`text-sm font-bold ${color}`}>{score}%</span>;
}
