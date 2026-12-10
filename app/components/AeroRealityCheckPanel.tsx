"use client";

import { useState } from "react";
import { FeasibilityIssue, FeasibilityReport, TravelStyleIntensity } from "../lib/adaptiveTypes";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";

export default function AeroRealityCheckPanel({
  report,
  travelStyle,
  budgetCapMajor,
  onChangeTravelStyle,
  onChangeBudgetCap,
  onRecalculate,
  onApplyPatch,
  onScrollToActivity,
}: {
  report: FeasibilityReport;
  travelStyle: TravelStyleIntensity;
  budgetCapMajor: number | null;
  onChangeTravelStyle: (s: TravelStyleIntensity) => void;
  onChangeBudgetCap: (cap: number | null) => void;
  onRecalculate: () => void;
  onApplyPatch: (issue: FeasibilityIssue) => Promise<void>;
  onScrollToActivity?: (activityId: string) => void;
}) {
  const [budgetDraft, setBudgetDraft] = useState(
    budgetCapMajor ? String(budgetCapMajor) : ""
  );
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [previewIssueId, setPreviewIssueId] = useState<string | null>(null);

  const scoreTone =
    report.score >= 80
      ? "text-emerald-500 border-emerald-500/30 bg-emerald-500/10"
      : report.score >= 55
      ? "text-amber-500 border-amber-500/30 bg-amber-500/10"
      : "text-rose-500 border-rose-500/30 bg-rose-500/10";

  const categories = [
    { label: "Schedule (30%)", value: report.breakdown.schedule },
    { label: "Transport (20%)", value: report.breakdown.transportation },
    { label: "Budget (20%)", value: report.breakdown.budget },
    { label: "Comfort & Access (15%)", value: report.breakdown.comfortAccessibility },
    { label: "Readiness (15%)", value: report.breakdown.readiness },
  ];

  const handleConfirmApply = async (issue: FeasibilityIssue) => {
    setApplyingId(issue.id);
    try {
      await onApplyPatch(issue);
      setPreviewIssueId(null);
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header & Score Summary */}
      <div className="rounded-3xl bg-white/85 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
              <ShieldAlert className="h-3.5 w-3.5" /> AERO Reality Check
            </div>
            <h3 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white tracking-tight">
              Trip Feasibility &amp; Conflict Audit
            </h3>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-xl">
              Deterministic schedule, buffer, comfort, and budget validation. Score is an advisory indicator — not a guarantee.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div
              className={`h-24 w-24 rounded-3xl border-2 flex flex-col items-center justify-center ${scoreTone}`}
            >
              <span className="text-3xl font-black tracking-tighter">
                {report.score}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest opacity-80">
                / 100
              </span>
            </div>
            <button
              type="button"
              onClick={onRecalculate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-white/10 text-xs font-bold text-zinc-800 dark:text-zinc-200 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Recalculate
            </button>
          </div>
        </div>

        {/* Pace & Optional Budget Config */}
        <div className="mt-6 pt-6 border-t border-zinc-200/80 dark:border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 flex items-center gap-1.5">
              <SlidersHorizontal className="h-3 w-3" /> Group Travel Pace
            </p>
            <div className="flex flex-wrap gap-2">
              {(["relaxed", "balanced", "intensive"] as TravelStyleIntensity[]).map(
                (style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => onChangeTravelStyle(style)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize border transition-all ${
                      travelStyle === style
                        ? "bg-emerald-500 text-white dark:text-zinc-950 border-emerald-500"
                        : "bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/10"
                    }`}
                  >
                    {style}
                  </button>
                )
              )}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
              Target Trip Budget Cap (Optional)
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min="0"
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                placeholder="e.g. 50000"
                className="flex-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-xl px-3.5 py-2 text-xs font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => {
                  const val = Number(budgetDraft);
                  onChangeBudgetCap(val > 0 ? val : null);
                }}
                className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold uppercase tracking-wider hover:opacity-90"
              >
                Apply
              </button>
            </div>
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mt-6">
          {categories.map((cat) => (
            <div
              key={cat.label}
              className="rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-white/5 p-3.5"
            >
              <div className="flex items-center justify-between text-xs font-bold mb-2">
                <span className="text-zinc-500 dark:text-zinc-400 truncate pr-2">
                  {cat.label}
                </span>
                <span className="text-zinc-900 dark:text-white">{cat.value}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    cat.value >= 80
                      ? "bg-emerald-500"
                      : cat.value >= 55
                      ? "bg-amber-500"
                      : "bg-rose-500"
                  }`}
                  style={{ width: `${cat.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detected Issues */}
      <div className="space-y-3">
        <h4 className="text-xs font-black uppercase tracking-widest text-zinc-500 px-1">
          Detected Conflicts &amp; Recommendations ({report.issues.length})
        </h4>

        {report.issues.length === 0 ? (
          <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/[0.06] p-6 flex items-center gap-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            No scheduling overlaps or transfer conflicts detected across known data.
          </div>
        ) : (
          report.issues.map((issue) => {
            const isCritical = issue.severity === "critical";
            const isWarning = issue.severity === "warning";
            const isPreviewing = previewIssueId === issue.id;

            return (
              <div
                key={issue.id}
                className={`rounded-3xl border p-5 transition-all ${
                  isCritical
                    ? "bg-rose-500/[0.06] border-rose-500/30"
                    : isWarning
                    ? "bg-amber-500/[0.06] border-amber-500/25"
                    : "bg-white/80 dark:bg-zinc-900/60 border-zinc-200 dark:border-white/10"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`h-9 w-9 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isCritical
                          ? "bg-rose-500/15 text-rose-500"
                          : isWarning
                          ? "bg-amber-500/15 text-amber-500"
                          : "bg-sky-500/15 text-sky-500"
                      }`}
                    >
                      {isCritical ? (
                        <AlertOctagon className="h-4 w-4" />
                      ) : isWarning ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <Info className="h-4 w-4" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                            isCritical
                              ? "bg-rose-500 text-white"
                              : isWarning
                              ? "bg-amber-500 text-zinc-950"
                              : "bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                          }`}
                        >
                          {issue.severity}
                        </span>
                        <h5 className="font-bold text-sm sm:text-base text-zinc-900 dark:text-white">
                          {issue.title}
                        </h5>
                      </div>
                      <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 font-medium">
                        {issue.description}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        <strong className="text-zinc-700 dark:text-zinc-300">Why:</strong>{" "}
                        {issue.reasoning}
                      </p>
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 pt-0.5">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        Suggested fix: {issue.suggestedSolution} (+{issue.estimatedScoreImprovement} pts est.)
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {issue.affectedActivityIds[0] && onScrollToActivity && (
                      <button
                        type="button"
                        onClick={() => onScrollToActivity(issue.affectedActivityIds[0])}
                        className="px-3.5 py-2 rounded-full bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-[11px] font-bold text-zinc-700 dark:text-zinc-300 transition-colors"
                      >
                        Inspect
                      </button>
                    )}
                    {issue.proposedPatch && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewIssueId(isPreviewing ? null : issue.id)
                        }
                        className="px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 text-[11px] font-black uppercase tracking-wider transition-colors"
                      >
                        {isPreviewing ? "Cancel Preview" : "Preview Fix"}
                      </button>
                    )}
                  </div>
                </div>

                {isPreviewing && issue.proposedPatch && (
                  <div className="mt-4 pt-4 border-t border-zinc-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Proposed change:{" "}
                      {issue.proposedPatch.date && `Date → ${issue.proposedPatch.date} `}
                      {issue.proposedPatch.time && `Time → ${issue.proposedPatch.time}`}
                    </p>
                    <button
                      type="button"
                      disabled={applyingId === issue.id}
                      onClick={() => handleConfirmApply(issue)}
                      className="px-5 py-2 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest hover:opacity-90 disabled:opacity-50"
                    >
                      {applyingId === issue.id ? "Applying..." : "Confirm & Apply Fix"}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Incomplete / Unknown Data (Explicitly Separated) */}
      {report.unknownItems.length > 0 && (
        <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-zinc-50/80 dark:bg-zinc-900/40 p-5">
          <p className="text-xs font-black uppercase tracking-widest text-zinc-500 mb-3 flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-zinc-400" />
            Unverified / Unknown Information ({report.unknownItems.length})
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">
            Missing inputs are listed separately below and are not assumed safe.
          </p>
          <ul className="space-y-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
            {report.unknownItems.map((item, idx) => (
              <li key={idx}>• {item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

