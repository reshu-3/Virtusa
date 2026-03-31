import { AlertTriangle, ArrowRight, Quote } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Discrepancy } from "~backend/audit/types";

interface Props {
  discrepancy: Discrepancy;
  index: number;
}

const severityConfig = {
  high: {
    badge: "bg-red-950 text-red-400 border-red-800",
    border: "border-red-900/40",
    bg: "bg-red-950/10",
    accent: "bg-red-500",
    icon: "text-red-400",
  },
  medium: {
    badge: "bg-amber-950 text-amber-400 border-amber-800",
    border: "border-amber-900/40",
    bg: "bg-amber-950/10",
    accent: "bg-amber-500",
    icon: "text-amber-400",
  },
  low: {
    badge: "bg-blue-950 text-blue-400 border-blue-800",
    border: "border-blue-900/40",
    bg: "bg-blue-950/10",
    accent: "bg-blue-500",
    icon: "text-blue-400",
  },
};

const typeLabels: Record<string, string> = {
  missed_comorbidity: "Missed Comorbidity",
  upcoded: "Upcoding Detected",
  undercoded: "Undercoding Detected",
  incorrect_code: "Incorrect Code",
};

export default function DiscrepancyCard({ discrepancy, index }: Props) {
  const c = severityConfig[discrepancy.severity];

  return (
    <div
      className={`border ${c.border} ${c.bg} rounded-xl overflow-hidden transition-all duration-300`}
      style={{ animationDelay: `${index * 100}ms` }}
    >
      {/* Top accent bar */}
      <div className={`h-0.5 w-full ${c.accent}`} />

      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className={`w-4 h-4 ${c.icon} flex-shrink-0`} />
            <span className="text-sm font-semibold text-slate-200">
              {typeLabels[discrepancy.type] ?? discrepancy.type}
            </span>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <Badge className={`text-xs border ${c.badge} uppercase`}>
              {discrepancy.severity}
            </Badge>
          </div>
        </div>

        <p className="text-xs text-slate-400 mb-4">{discrepancy.description}</p>

        {/* Code comparison */}
        <div className="flex items-center gap-2 mb-4 p-3 bg-slate-800/60 rounded-lg">
          <div className="flex-1 text-center">
            <p className="text-xs text-slate-500 mb-1">Human Code</p>
            <p className="font-mono text-sm font-bold text-red-400 bg-red-950/40 px-2 py-1 rounded inline-block">
              {discrepancy.humanCode}
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-600 flex-shrink-0" />
          <div className="flex-1 text-center">
            <p className="text-xs text-slate-500 mb-1">AI Suggested</p>
            <p className="font-mono text-sm font-bold text-emerald-400 bg-emerald-950/40 px-2 py-1 rounded inline-block">
              {discrepancy.aiSuggestedCode}
            </p>
          </div>
        </div>

        {/* Financial impact */}
        <div className="flex items-center gap-2 mb-4">
          <span className="text-xs text-slate-500">Financial Impact:</span>
          <span
            className={`text-xs font-semibold ${
              discrepancy.financialImpact.startsWith("+")
                ? "text-emerald-400"
                : discrepancy.financialImpact.startsWith("-")
                ? "text-red-400"
                : "text-slate-400"
            }`}
          >
            {discrepancy.financialImpact}
          </span>
        </div>

        {/* Supporting text */}
        {discrepancy.supportingText && (
          <div className="mb-4">
            <p className="text-xs text-slate-500 mb-2 flex items-center gap-1">
              <Quote className="w-3 h-3" />
              Clinical Evidence
            </p>
            <blockquote className="border-l-2 border-blue-600 pl-3 py-1 bg-blue-950/20 rounded-r">
              <p className="text-xs text-blue-300 italic leading-relaxed">
                "{discrepancy.supportingText}"
              </p>
            </blockquote>
          </div>
        )}

        {/* Audit defense */}
        <div>
          <p className="text-xs text-slate-500 mb-2">Audit Defense</p>
          <p className="text-xs text-slate-400 leading-relaxed bg-slate-800/40 rounded-lg p-3">
            {discrepancy.auditDefense}
          </p>
        </div>
      </div>
    </div>
  );
}
