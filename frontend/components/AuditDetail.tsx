import { useEffect, useState, useRef } from "react";
import {
  ArrowLeft,
  Loader2,
  Play,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  FileText,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import backend from "~backend/client";
import type { AuditResult } from "~backend/audit/types";
import type { View } from "../App";
import AgentPipeline from "./AgentPipeline";
import DiscrepancyCard from "./DiscrepancyCard";
import ComplianceGauge from "./ComplianceGauge";

interface Props {
  auditId: string;
  navigate: (v: View) => void;
}

const statusConfig = {
  pending: { label: "Pending Review", className: "bg-slate-700 text-slate-300" },
  processing: { label: "Processing", className: "bg-blue-900 text-blue-300" },
  completed: { label: "Approved", className: "bg-emerald-900 text-emerald-300" },
  flagged: { label: "Flagged", className: "bg-red-900 text-red-300" },
};

export default function AuditDetail({ auditId, navigate }: Props) {
  const { toast } = useToast();
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [pipelinePhase, setPipelinePhase] = useState<"idle" | "processing" | "completed">("idle");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Stop any active polling
  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  // Start polling every 3s — auto-stops when audit is done
  const startPolling = () => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const data = await backend.audit.get({ auditId });
        setAudit(data);
        if (data.status === "completed" || data.status === "flagged") {
          setPipelinePhase("completed");
          setProcessing(false);
          stopPolling();
        } else if (data.status === "pending") {
          // Failed and reset — stop polling
          setPipelinePhase("idle");
          setProcessing(false);
          stopPolling();
        }
      } catch (e) {
        console.error("Poll error", e);
      }
    }, 3000);
  };

  const fetchAudit = async () => {
    try {
      const data = await backend.audit.get({ auditId });
      setAudit(data);
      if (data.status === "completed" || data.status === "flagged") {
        setPipelinePhase("completed");
      } else if (data.status === "processing") {
        // Audit is being processed in background — show animation and poll
        setPipelinePhase("processing");
        setProcessing(true);
        startPolling();
      }
    } catch (e) {
      console.error("Failed to fetch audit", e);
      toast({ title: "Error", description: "Failed to load audit.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAudit();
    return () => stopPolling();
  }, [auditId]);

  const handleProcess = async () => {
    setProcessing(true);
    setPipelinePhase("processing");
    try {
      await backend.audit.process({ auditId });
      // Backend returns immediately — start polling for results
      startPolling();
    } catch (e) {
      console.error("Processing error", e);
      toast({ title: "Processing failed", description: "Please try again.", variant: "destructive" });
      setPipelinePhase("idle");
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Loading audit...</span>
        </div>
      </div>
    );
  }

  if (!audit) return null;

  const sc = statusConfig[audit.status];
  const isPending = audit.status === "pending";
  const isProcessed = audit.status === "completed" || audit.status === "flagged";

  return (
    <div className="min-h-screen bg-[#0f172a]">
      {/* Header */}
      <header className="border-b border-slate-800 bg-[#0f172a]/95 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate({ page: "dashboard" })}
              className="text-slate-500 hover:text-white transition-colors flex items-center gap-1.5 text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              Dashboard
            </button>
            <div className="w-px h-4 bg-slate-700" />
            <div>
              <h1 className="text-base font-semibold text-white">{audit.patientName}</h1>
              <p className="text-xs text-slate-500">{audit.patientId} · {audit.id}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge className={`text-xs border-0 ${sc.className}`}>{sc.label}</Badge>
            {isPending && !processing && (
              <Button
                onClick={handleProcess}
                className="bg-blue-600 hover:bg-blue-500 text-white gap-2 shadow-lg shadow-blue-900/30"
              >
                <Play className="w-4 h-4" />
                Run AI Audit
              </Button>
            )}
            {processing && (
              <Button disabled className="bg-blue-800 text-blue-300 gap-2 cursor-not-allowed">
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing...
              </Button>
            )}
            {isProcessed && (
              <Button
                onClick={fetchAudit}
                variant="outline"
                size="sm"
                className="border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 bg-transparent gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        {/* Agent Pipeline */}
        <AgentPipeline phase={processing ? "processing" : pipelinePhase} />

        {/* Main grid */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Human vs AI codes */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-800">
                <h2 className="text-sm font-semibold text-slate-300">Code Comparison</h2>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                    <p className="text-xs text-slate-500 uppercase tracking-wider mb-3">Human Coder</p>
                    <div className="space-y-2">
                      <CodeRow label="ICD-10" code={audit.humanCoding.diagnosisCode} />
                      <CodeRow label="CPT" code={audit.humanCoding.procedureCode} />
                    </div>
                    <p className="text-xs text-slate-500 mt-3 italic">{audit.humanCoding.description}</p>
                  </div>
                  <div className="bg-blue-950/20 rounded-lg p-4 border border-blue-800/30">
                    <p className="text-xs text-blue-400 uppercase tracking-wider mb-3">AI Suggestions</p>
                    <div className="space-y-2">
                      {audit.aiSuggestions.map((s) => (
                        <div key={s.code} className="flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-500">{s.type}</span>
                          <span className="font-mono text-xs font-bold text-emerald-400 bg-emerald-950/40 px-1.5 py-0.5 rounded">
                            {s.code}
                          </span>
                          <span className="text-xs text-slate-400 truncate flex-1">{s.description.slice(0, 28)}…</span>
                          <span className="text-xs text-blue-400">{Math.round(s.confidence * 100)}%</span>
                        </div>
                      ))}
                      {audit.aiSuggestions.length === 0 && !isProcessed && (
                        <p className="text-xs text-slate-600 italic">Run audit to see suggestions</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Discrepancies */}
            {isProcessed && (
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <h2 className="text-sm font-semibold text-slate-300">
                    Discrepancies Found
                  </h2>
                  {audit.discrepancies.length > 0 ? (
                    <Badge className="bg-red-950 text-red-400 border-red-800 text-xs">
                      {audit.discrepancies.length}
                    </Badge>
                  ) : (
                    <Badge className="bg-emerald-950 text-emerald-400 border-emerald-800 text-xs">
                      None
                    </Badge>
                  )}
                </div>
                {audit.discrepancies.length === 0 ? (
                  <div className="bg-emerald-950/20 border border-emerald-800/30 rounded-xl p-6 flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                    <p className="text-sm text-emerald-300">
                      No significant discrepancies detected. Human coding is aligned with AI analysis.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {audit.discrepancies.map((d, i) => (
                      <DiscrepancyCard key={i} discrepancy={d} index={i} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* AI Suggestions Detail */}
            {isProcessed && audit.aiSuggestions.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-800">
                  <h2 className="text-sm font-semibold text-slate-300">AI Code Justifications</h2>
                </div>
                <div className="p-6 space-y-4">
                  {audit.aiSuggestions.map((s, i) => (
                    <div key={i} className="border border-slate-800 rounded-lg p-4">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-emerald-400">{s.code}</span>
                          <Badge className="text-xs bg-slate-800 text-slate-400 border-slate-700">
                            {s.type}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-500 rounded-full"
                              style={{ width: `${s.confidence * 100}%` }}
                            />
                          </div>
                          <span className="text-xs text-blue-400">{Math.round(s.confidence * 100)}%</span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-300 mb-2">{s.description}</p>
                      {s.supportingText && (
                        <blockquote className="border-l-2 border-slate-600 pl-3 mb-2">
                          <p className="text-xs text-slate-500 italic">"{s.supportingText}"</p>
                        </blockquote>
                      )}
                      <p className="text-xs text-slate-500">{s.justification}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right column */}
          <div className="space-y-6">
            {/* Compliance gauge */}
            {isProcessed ? (
              <ComplianceGauge score={audit.complianceScore} />
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col items-center">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-4">
                  Compliance Score
                </p>
                <div className="w-36 h-36 rounded-full border-4 border-slate-800 flex items-center justify-center">
                  <span className="text-slate-700 text-sm">Pending</span>
                </div>
              </div>
            )}

            {/* Revenue impact */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-3">
                Revenue Impact
              </p>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-slate-500" />
                <span
                  className={`text-sm font-semibold ${
                    audit.estimatedRevenueImpact?.startsWith("+")
                      ? "text-emerald-400"
                      : audit.estimatedRevenueImpact?.startsWith("-")
                      ? "text-red-400"
                      : "text-slate-400"
                  }`}
                >
                  {audit.estimatedRevenueImpact || "—"}
                </span>
              </div>
            </div>

            {/* Note type info */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-3">
                Document Info
              </p>
              <div className="space-y-2">
                <InfoRow label="Type" value={audit.noteType.replace("_", " ")} />
                <InfoRow label="Patient" value={audit.patientName} />
                <InfoRow label="ID" value={audit.patientId} />
                {audit.processedAt && (
                  <InfoRow
                    label="Processed"
                    value={new Date(audit.processedAt).toLocaleTimeString()}
                  />
                )}
              </div>
            </div>

            {/* Overall recommendation */}
            {isProcessed && audit.overallRecommendation && (
              <div
                className={`border rounded-xl p-5 ${
                  audit.status === "flagged"
                    ? "border-red-900/40 bg-red-950/10"
                    : "border-emerald-800/30 bg-emerald-950/10"
                }`}
              >
                <div className="flex items-center gap-2 mb-3">
                  {audit.status === "flagged" ? (
                    <AlertTriangle className="w-4 h-4 text-red-400" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  )}
                  <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                    Recommendation
                  </p>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{audit.overallRecommendation}</p>
              </div>
            )}

            {/* Pending state prompt */}
            {isPending && !processing && (
              <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 text-center">
                <FileText className="w-8 h-8 text-slate-600 mx-auto mb-3" />
                <p className="text-sm text-slate-400 mb-4">
                  Claim ready for AI audit. Click "Run AI Audit" to start the multi-agent analysis pipeline.
                </p>
                <Button
                  onClick={handleProcess}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/30"
                >
                  <Play className="w-4 h-4 mr-2" />
                  Run AI Audit
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CodeRow({ label, code }: { label: string; code: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="font-mono text-xs font-bold text-slate-200 bg-slate-700/60 px-1.5 py-0.5 rounded">
        {code}
      </span>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="text-xs text-slate-300 capitalize">{value}</span>
    </div>
  );
}
