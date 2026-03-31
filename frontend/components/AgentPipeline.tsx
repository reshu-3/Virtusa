import { CheckCircle2, Loader2, Circle, BookOpen, Brain, ShieldCheck } from "lucide-react";

type AgentStatus = "idle" | "processing" | "completed";

interface Agent {
  name: string;
  subtitle: string;
  icon: React.ReactNode;
  status: AgentStatus;
}

interface Props {
  phase: "idle" | "processing" | "completed";
}

export default function AgentPipeline({ phase }: Props) {
  const agents: Agent[] = [
    {
      name: "Clinical Reader",
      subtitle: "Ingests & parses clinical notes",
      icon: <BookOpen className="w-5 h-5" />,
      status:
        phase === "idle" ? "idle" : "completed",
    },
    {
      name: "Coding Logic",
      subtitle: "Generates ICD-10 & CPT codes",
      icon: <Brain className="w-5 h-5" />,
      status:
        phase === "idle"
          ? "idle"
          : phase === "processing"
          ? "processing"
          : "completed",
    },
    {
      name: "Auditor",
      subtitle: "Compares & validates codes",
      icon: <ShieldCheck className="w-5 h-5" />,
      status: phase === "completed" ? "completed" : "idle",
    },
  ];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-4">
        Agent Pipeline
      </p>
      <div className="flex items-center gap-2">
        {agents.map((agent, i) => (
          <div key={agent.name} className="flex items-center gap-2 flex-1">
            <AgentCard agent={agent} />
            {i < agents.length - 1 && (
              <div className={`h-px flex-shrink-0 w-6 transition-colors duration-700 ${
                agent.status === "completed" ? "bg-blue-500" : "bg-slate-700"
              }`} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function AgentCard({ agent }: { agent: Agent }) {
  const configs = {
    idle: {
      border: "border-slate-700",
      bg: "bg-slate-800/50",
      icon: "text-slate-600",
      status: <Circle className="w-3.5 h-3.5 text-slate-700" />,
      label: "Idle",
      labelColor: "text-slate-600",
    },
    processing: {
      border: "border-blue-600/50",
      bg: "bg-blue-950/30",
      icon: "text-blue-400",
      status: <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin" />,
      label: "Processing",
      labelColor: "text-blue-400",
    },
    completed: {
      border: "border-emerald-700/50",
      bg: "bg-emerald-950/30",
      icon: "text-emerald-400",
      status: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
      label: "Done",
      labelColor: "text-emerald-400",
    },
  };

  const c = configs[agent.status];

  return (
    <div
      className={`flex-1 border ${c.border} ${c.bg} rounded-lg p-3 transition-all duration-500 min-w-0`}
    >
      <div className={`${c.icon} mb-2 transition-colors`}>{agent.icon}</div>
      <div className="text-xs font-semibold text-slate-300 leading-tight mb-0.5 truncate">
        {agent.name}
      </div>
      <div className="text-xs text-slate-600 truncate hidden sm:block">{agent.subtitle}</div>
      <div className={`flex items-center gap-1 mt-2 ${c.labelColor}`}>
        {c.status}
        <span className="text-xs">{c.label}</span>
      </div>
    </div>
  );
}
