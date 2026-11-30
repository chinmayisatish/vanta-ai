import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  CheckCircle2,
  Flame,
  MessageSquare,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  FileText,
} from "lucide-react";
import { DEMO_SAMPLE_REVIEWS } from "../data/demoData";
import { InterviewReview, PressureMode, UserProfile } from "../types/vanta";
import {
  fetchAllUserReviews,
  loadUserProfile,
  saveUserProfile,
} from "../utils/storage";

interface ProgressPageProps {
  profileVersion: number;
  onProfileUpdated: () => void;
}

type DateRangeKey = "7d" | "30d" | "90d" | "all";

const TRACKED_CATEGORIES = [
  "Introduction",
  "Technical",
  "Behavioural",
  "Situational",
  "HR Basics",
  "Career Goals",
];

export const ProgressPage: React.FC<ProgressPageProps> = ({
  profileVersion,
  onProfileUpdated,
}) => {
  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile());
  const [userReviews, setUserReviews] = useState<InterviewReview[]>([]);
  const [dateRange, setDateRange] = useState<DateRangeKey>("all");
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);

  useEffect(() => {
    setProfile(loadUserProfile());
  }, [profileVersion]);

  useEffect(() => {
    let active = true;
    fetchAllUserReviews().then((list) => {
      if (active) setUserReviews(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const combinedReviews = useMemo(() => {
    const base = profile.showDemoData
      ? [...userReviews, ...DEMO_SAMPLE_REVIEWS]
      : userReviews;
    return base.sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }, [userReviews, profile.showDemoData]);

  const filteredReviews = useMemo(() => {
    const now = Date.now();
    const dayMs = 1000 * 60 * 60 * 24;
    return combinedReviews.filter((r) => {
      if (dateRange === "all") return true;
      const diff = now - new Date(r.createdAt).getTime();
      if (dateRange === "7d") return diff <= 7 * dayMs;
      if (dateRange === "30d") return diff <= 30 * dayMs;
      return diff <= 90 * dayMs;
    });
  }, [combinedReviews, dateRange]);

  const includesDemo = filteredReviews.some((r) => r.isDemoData);

  // Metrics
  const totalInterviews = filteredReviews.length;
  const totalQuestions = filteredReviews.reduce(
    (sum, r) => sum + r.questionsAnswered,
    0
  );
  const scored = filteredReviews.filter((r) => typeof r.overallScore === "number");
  const avgScore =
    scored.length > 0
      ? Math.round(
          scored.reduce((sum, r) => sum + (r.overallScore || 0), 0) /
            scored.length
        )
      : null;

  // Practice Streak (consecutive active days based on available reviews)
  const practiceStreakDays = useMemo(() => {
    if (filteredReviews.length === 0) return 0;
    const uniqueDays = Array.from(
      new Set(
        filteredReviews.map((r) =>
          new Date(r.createdAt).toISOString().slice(0, 10)
        )
      )
    ).sort();
    let streak = 1;
    for (let i = uniqueDays.length - 1; i > 0; i--) {
      const curr = new Date(uniqueDays[i]).getTime();
      const prev = new Date(uniqueDays[i - 1]).getTime();
      const gapDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
      if (gapDays === 1) streak++;
      else break;
    }
    return streak;
  }, [filteredReviews]);

  // Category-wise averages from real evaluations
  const categoryStats = useMemo(() => {
    return TRACKED_CATEGORIES.map((cat) => {
      const scores: number[] = [];
      filteredReviews.forEach((r) => {
        r.turns.forEach((t) => {
          if (
            t.category === cat &&
            t.evaluation?.evaluated &&
            typeof t.evaluation.score === "number"
          ) {
            scores.push(t.evaluation.score);
          }
        });
      });
      const avg =
        scores.length > 0
          ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
          : null;
      return { category: cat, average: avg, count: scores.length };
    });
  }, [filteredReviews]);

  // Recurring strengths & areas to improve
  const recurringStrengths = useMemo(() => {
    const counts = new Map<string, number>();
    filteredReviews.forEach((r) => {
      r.recurringStrengths.forEach((s) => {
        counts.set(s, (counts.get(s) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([text, count]) => ({ text, count }));
  }, [filteredReviews]);

  const recurringAreas = useMemo(() => {
    const counts = new Map<string, number>();
    filteredReviews.forEach((r) => {
      r.areasToImprove.forEach((a) => {
        counts.set(a, (counts.get(a) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([text, count]) => ({ text, count }));
  }, [filteredReviews]);

  // Pressure mode performance
  const pressureStats = useMemo(() => {
    const modes: PressureMode[] = ["Friendly", "Strict", "Rushed"];
    return modes.map((mode) => {
      const matching = filteredReviews.filter(
        (r) => r.pressureMode === mode && typeof r.overallScore === "number"
      );
      const avg =
        matching.length > 0
          ? Math.round(
              matching.reduce((s, r) => s + (r.overallScore || 0), 0) /
                matching.length
            )
          : null;
      return { mode, average: avg, count: matching.length };
    });
  }, [filteredReviews]);

  // Growth insight derived strictly from actual data
  const growthInsight = useMemo(() => {
    const validCats = categoryStats.filter((c) => c.average !== null);
    if (validCats.length === 0) {
      return "Complete an evaluated interview session to unlock data-driven recommendations tailored to your weakest category.";
    }
    const weakest = [...validCats].sort(
      (a, b) => (a.average ?? 100) - (b.average ?? 100)
    )[0];
    return `Your lowest category average right now is ${weakest.category} (${weakest.average}%). Practice a focused round targeting ${weakest.category} questions with concrete measurable examples to lift your overall average.`;
  }, [categoryStats]);

  // Chart data points
  const chartPoints = useMemo(() => {
    return scored.map((r, idx) => ({
      idx,
      id: r.id,
      score: r.overallScore || 0,
      role: r.role,
      dateLabel: new Date(r.createdAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      isDemo: Boolean(r.isDemoData),
    }));
  }, [scored]);

  const toggleDemoData = (enabled: boolean) => {
    const next = { ...profile, showDemoData: enabled };
    saveUserProfile(next);
    setProfile(next);
    onProfileUpdated();
  };

  // SVG chart coordinates
  const svgW = 540;
  const svgH = 210;
  const padL = 34;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const coords = chartPoints.map((pt, i) => {
    const x =
      chartPoints.length === 1
        ? padL + plotW / 2
        : padL + (i / (chartPoints.length - 1)) * plotW;
    const y = padT + plotH - (pt.score / 100) * plotH;
    return { ...pt, x, y };
  });

  const linePath =
    coords.length > 0
      ? coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x} ${c.y}`).join(" ")
      : "";
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x} ${padT + plotH} L ${coords[0].x} ${padT + plotH} Z`
      : "";

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#09090B] py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
              Your Progress, Your Growth.
            </h1>
            <p className="mt-2 text-sm text-[#B8AEB2] sm:text-base max-w-2xl">
              See how your confidence, communication and interview performance develop with every practice session.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => toggleDemoData(!profile.showDemoData)}
              className="rounded-xl border border-[#34252B] bg-[#181316] px-4 py-2.5 text-xs font-medium text-[#B8AEB2] hover:border-[#B5122B] hover:text-white"
            >
              {profile.showDemoData ? "Hide DEMO DATA" : "Show DEMO DATA"}
            </button>
            <Link
              to="/setup"
              className="inline-flex items-center justify-center rounded-xl bg-[#B5122B] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#E11D3F]"
            >
              Start New Practice
            </Link>
          </div>
        </div>

        {/* Date Filter Segmented Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-semibold text-white">
              Performance Overview
            </h2>
            {includesDemo && (
              <span className="text-[11px] font-semibold tracking-wider text-amber-400">
                · Includes DEMO DATA
              </span>
            )}
          </div>

          <div className="inline-flex items-center rounded-xl border border-[#34252B] bg-[#110D10] p-1">
            {(
              [
                { key: "7d", label: "Last 7 Days" },
                { key: "30d", label: "Last 30 Days" },
                { key: "90d", label: "Last 3 Months" },
                { key: "all", label: "All Time" },
              ] as { key: DateRangeKey; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setDateRange(opt.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  dateRange === opt.key
                    ? "bg-[#B5122B] text-white"
                    : "text-[#B8AEB2] hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filteredReviews.length === 0 ? (
          <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-12 text-center space-y-4">
            <TrendingUp className="mx-auto h-10 w-10 text-[#797177]" />
            <h3 className="font-display text-xl font-bold text-white">
              Your growth journey starts here.
            </h3>
            <p className="mx-auto max-w-md text-sm text-[#B8AEB2]">
              Complete your first AI practice interview to unlock real performance charts, category averages, and personalised growth insights.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/setup"
                className="rounded-xl bg-[#B5122B] px-6 py-3 text-sm font-semibold text-white hover:bg-[#E11D3F]"
              >
                Start Your First Practice
              </Link>
              {!profile.showDemoData && (
                <button
                  type="button"
                  onClick={() => toggleDemoData(true)}
                  className="rounded-xl border border-[#34252B] bg-[#110D10] px-5 py-3 text-sm font-medium text-[#B8AEB2] hover:text-white"
                >
                  Preview with DEMO DATA
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* 4 KPI Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-5">
                <div className="flex items-center justify-between text-xs text-[#B8AEB2]">
                  <span>1. Total Practice Interviews</span>
                  <FileText className="h-4 w-4 text-[#797177]" />
                </div>
                <p className="mt-3 font-display text-2xl font-bold text-white tabular-nums">
                  {totalInterviews}
                </p>
                <p className="mt-1 text-[11px] text-[#797177]">
                  {includesDemo ? "DEMO DATA included" : "Completed sessions"}
                </p>
              </div>

              <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-5">
                <div className="flex items-center justify-between text-xs text-[#B8AEB2]">
                  <span>2. Questions Answered</span>
                  <MessageSquare className="h-4 w-4 text-[#797177]" />
                </div>
                <p className="mt-3 font-display text-2xl font-bold text-white tabular-nums">
                  {totalQuestions}
                </p>
                <p className="mt-1 text-[11px] text-[#797177]">
                  {includesDemo ? "DEMO DATA included" : "Responses evaluated"}
                </p>
              </div>

              <div className="rounded-2xl border border-[#B5122B] bg-[#21191E] p-5">
                <div className="flex items-center justify-between text-xs text-[#B8AEB2]">
                  <span>3. Average Performance Score</span>
                  <Award className="h-4 w-4 text-[#E11D3F]" />
                </div>
                <p className="mt-3 font-display text-2xl font-bold text-white tabular-nums">
                  {avgScore !== null ? `${avgScore}%` : "—"}
                </p>
                <p className="mt-1 text-[11px] text-[#E11D3F]">
                  {includesDemo ? "DEMO DATA included" : "Across evaluated sessions"}
                </p>
              </div>

              <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-5">
                <div className="flex items-center justify-between text-xs text-[#B8AEB2]">
                  <span>4. Practice Streak</span>
                  <Flame className="h-4 w-4 text-[#E11D3F]" />
                </div>
                <p className="mt-3 font-display text-2xl font-bold text-white tabular-nums">
                  {practiceStreakDays} {practiceStreakDays === 1 ? "day" : "days"}
                </p>
                <p className="mt-1 text-[11px] text-[#797177]">
                  Active consecutive days
                </p>
              </div>
            </div>

            {/* Chart & Category Breakdown */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Performance Over Time Line Chart */}
              <div className="lg:col-span-7 rounded-2xl border border-[#34252B] bg-[#181316] p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">
                      Performance Over Time
                    </h3>
                    <p className="text-xs text-[#797177]">
                      Session scores across completed evaluations
                    </p>
                  </div>
                  {hoveredPointIdx !== null && coords[hoveredPointIdx] && (
                    <div className="rounded-lg border border-[#B5122B] bg-[#110D10] px-3 py-1.5 text-xs">
                      <span className="font-semibold text-white">
                        {coords[hoveredPointIdx].role}
                      </span>
                      <span className="ml-2 font-mono font-bold text-[#E11D3F] tabular-nums">
                        {coords[hoveredPointIdx].score}%
                      </span>
                    </div>
                  )}
                </div>

                {coords.length === 0 ? (
                  <p className="py-16 text-center text-xs text-[#797177]">
                    No scored sessions in this timeframe yet.
                  </p>
                ) : (
                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      className="w-full h-56 overflow-visible"
                      role="img"
                      aria-label="Performance score trend chart"
                    >
                      <defs>
                        <linearGradient id="vantaChartFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#E11D3F" stopOpacity="0.45" />
                          <stop offset="100%" stopColor="#650D20" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>

                      {[0, 25, 50, 75, 100].map((val) => {
                        const y = padT + plotH - (val / 100) * plotH;
                        return (
                          <g key={val}>
                            <line
                              x1={padL}
                              x2={svgW - padR}
                              y1={y}
                              y2={y}
                              stroke="#34252B"
                              strokeDasharray="3 3"
                              strokeWidth="1"
                            />
                            <text
                              x={padL - 8}
                              y={y + 3}
                              textAnchor="end"
                              fill="#797177"
                              fontSize="10"
                              className="font-mono"
                            >
                              {val}
                            </text>
                          </g>
                        );
                      })}

                      {coords.length > 1 && (
                        <path d={areaPath} fill="url(#vantaChartFill)" />
                      )}
                      {coords.length > 1 && (
                        <path
                          d={linePath}
                          fill="none"
                          stroke="#E11D3F"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}

                      {coords.map((pt, i) => (
                        <g
                          key={pt.id}
                          onMouseEnter={() => setHoveredPointIdx(i)}
                          onMouseLeave={() => setHoveredPointIdx(null)}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={hoveredPointIdx === i ? 6 : 4.5}
                            fill="#E11D3F"
                            stroke="#FFFFFF"
                            strokeWidth="1.5"
                          />
                          <text
                            x={pt.x}
                            y={svgH - 8}
                            textAnchor="middle"
                            fill="#797177"
                            fontSize="10"
                          >
                            {pt.dateLabel}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>
                )}
              </div>

              {/* Category-wise Performance */}
              <div className="lg:col-span-5 rounded-2xl border border-[#34252B] bg-[#181316] p-6">
                <h3 className="font-display text-base font-semibold text-white mb-1">
                  Category-wise Performance
                </h3>
                <p className="text-xs text-[#797177] mb-5">
                  Average score across core interview categories
                </p>

                <div className="space-y-4">
                  {categoryStats.map((item) => (
                    <div key={item.category}>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium text-white">
                          {item.category}
                        </span>
                        <span className="font-mono text-[#B8AEB2] tabular-nums">
                          {item.average !== null ? `${item.average}%` : "No data"}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#110D10] border border-[#34252B]/80">
                        <div
                          style={{ width: `${item.average ?? 0}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-[#B5122B] to-[#E11D3F] transition-all duration-300"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Strengths & Areas to Improve */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display text-base font-semibold text-white">
                    Your Strengths
                  </h3>
                  {includesDemo && (
                    <span className="text-[11px] font-medium text-amber-400">
                      DEMO DATA
                    </span>
                  )}
                </div>

                {recurringStrengths.length === 0 ? (
                  <p className="text-xs text-[#797177]">
                    No recurring strengths recorded yet.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {recurringStrengths.map((item) => (
                      <li
                        key={item.text}
                        className="flex items-start gap-3 rounded-xl border border-[#34252B] bg-[#110D10] p-3.5"
                      >
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-medium text-white">
                            {item.text}
                          </p>
                          <p className="text-[11px] text-[#797177]">
                            Observed in {item.count}{" "}
                            {item.count === 1 ? "session" : "sessions"}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display text-base font-semibold text-white">
                    Areas to Improve
                  </h3>
                  {includesDemo && (
                    <span className="text-[11px] font-medium text-amber-400">
                      DEMO DATA
                    </span>
                  )}
                </div>

                {recurringAreas.length === 0 ? (
                  <p className="text-xs text-[#797177]">
                    No recurring improvement themes recorded yet.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {recurringAreas.map((item) => (
                      <li
                        key={item.text}
                        className="flex items-start gap-3 rounded-xl border border-[#34252B] bg-[#110D10] p-3.5"
                      >
                        <AlertTriangle className="h-4 w-4 text-[#E11D3F] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-medium text-white">
                            {item.text}
                          </p>
                          <p className="text-[11px] text-[#797177]">
                            Flagged in {item.count}{" "}
                            {item.count === 1 ? "session" : "sessions"}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Pressure Mode Comparison */}
            <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-6">
              <h3 className="font-display text-base font-semibold text-white mb-4">
                Pressure Mode Performance
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {pressureStats.map((ps) => (
                  <div
                    key={ps.mode}
                    className={`rounded-xl border p-4 ${
                      ps.mode === "Strict"
                        ? "border-[#B5122B]/70 bg-[#21191E]"
                        : "border-[#34252B] bg-[#110D10]"
                    }`}
                  >
                    <p className="font-display text-sm font-semibold text-white">
                      {ps.mode}
                    </p>
                    <p className="mt-2 font-mono text-2xl font-bold text-[#E11D3F] tabular-nums">
                      {ps.average !== null ? `${ps.average}%` : "—"}
                    </p>
                    <p className="mt-1 text-xs text-[#797177] tabular-nums">
                      {ps.count} {ps.count === 1 ? "session" : "sessions"}
                      {includesDemo ? " · DEMO DATA" : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Activity & Growth Insights */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 rounded-2xl border border-[#34252B] bg-[#181316] p-6">
                <h3 className="font-display text-base font-semibold text-white mb-4">
                  Recent Activity
                </h3>
                <div className="space-y-3">
                  {[...filteredReviews]
                    .reverse()
                    .slice(0, 5)
                    .map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-4 rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-white">
                              {r.role} — {r.pressureMode}
                            </p>
                            {r.isDemoData && (
                              <span className="text-[10px] font-semibold text-amber-400">
                                DEMO DATA
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[#797177] tabular-nums">
                            {new Date(r.createdAt).toLocaleDateString()} · Score:{" "}
                            {r.overallScore !== null ? `${r.overallScore}%` : "N/A"}
                          </p>
                        </div>

                        <Link
                          to={`/review?id=${encodeURIComponent(r.id)}`}
                          className="text-xs font-semibold text-[#E11D3F] hover:underline whitespace-nowrap shrink-0"
                        >
                          View Review
                        </Link>
                      </div>
                    ))}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-[#B5122B]/60 vanta-cta-glow p-6 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-[#E11D3F] mb-2">
                    GROWTH INSIGHTS
                  </p>
                  <h3 className="font-display text-lg font-bold text-white">
                    Your Next Step
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#B8AEB2]">
                    {growthInsight}
                  </p>
                </div>

                <div className="mt-6">
                  <Link
                    to="/setup"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#B5122B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E11D3F]"
                  >
                    <span>Practice Now</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
