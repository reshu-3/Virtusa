interface Props {
  score: number;
}

export default function ComplianceGauge({ score }: Props) {
  const clampedScore = Math.max(0, Math.min(100, score));

  const color =
    clampedScore >= 80
      ? { stroke: "#10b981", text: "text-emerald-400", label: "Compliant", labelColor: "text-emerald-400" }
      : clampedScore >= 60
      ? { stroke: "#f59e0b", text: "text-amber-400", label: "Review", labelColor: "text-amber-400" }
      : { stroke: "#ef4444", text: "text-red-400", label: "Non-Compliant", labelColor: "text-red-400" };

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col items-center">
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-4">
        Compliance Score
      </p>
      <div className="relative w-36 h-36">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke="#1e293b"
            strokeWidth="10"
          />
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke={color.stroke}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-1000 ease-out"
            style={{ filter: `drop-shadow(0 0 6px ${color.stroke}60)` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-3xl font-bold ${color.text}`}>{clampedScore}</span>
          <span className="text-xs text-slate-500">/ 100</span>
        </div>
      </div>
      <span className={`mt-3 text-sm font-semibold ${color.labelColor}`}>{color.label}</span>
    </div>
  );
}
