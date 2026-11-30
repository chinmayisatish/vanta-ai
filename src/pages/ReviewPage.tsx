import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Search,
  Trash2,
  FileText,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  CheckCircle2,
  X,
  BarChart2,
  MessageSquare,
  Award,
  AlertTriangle,
} from "lucide-react";
import { ConfirmModal } from "../components/ConfirmModal";
import { DEMO_SAMPLE_REVIEWS } from "../data/demoData";
import { InterviewReview, QuestionCategory, UserProfile } from "../types/vanta";
import {
  clearAllUserReviews,
  fetchAllUserReviews,
  loadInterviewConfig,
  loadUserProfile,
  removeReviewById,
  saveInterviewConfig,
  saveUserProfile,
} from "../utils/storage";

interface ReviewPageProps {
  profileVersion: number;
  onProfileUpdated: () => void;
}

export const ReviewPage: React.FC<ReviewPageProps> = ({
  profileVersion,
  onProfileUpdated,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedId = searchParams.get("id");

  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile());
  const [userReviews, setUserReviews] = useState<InterviewReview[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [pressureFilter, setPressureFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("All");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "highest" | "lowest">("newest");

  // Detail state
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(requestedId);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [transcriptOpen, setTranscriptOpen] = useState(false);

  // Confirmation modals
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);

  useEffect(() => {
    setProfile(loadUserProfile());
  }, [profileVersion]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAllUserReviews()
      .then((list) => {
        if (active) setUserReviews(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allReviews = useMemo(() => {
    if (profile.showDemoData) {
      return [...userReviews, ...DEMO_SAMPLE_REVIEWS];
    }
    return userReviews;
  }, [userReviews, profile.showDemoData]);

  const roleOptions = useMemo(() => {
    const set = new Set<string>();
    allReviews.forEach((r) => set.add(r.role));
    return ["All", ...Array.from(set)];
  }, [allReviews]);

  const filteredReviews = useMemo(() => {
    const now = Date.now();
    return allReviews
      .filter((r) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const inRole = r.role.toLowerCase().includes(q);
          const inSummary = r.overallSummary.toLowerCase().includes(q);
          const inTurns = r.turns.some(
            (t) =>
              t.question.toLowerCase().includes(q) ||
              t.answer.toLowerCase().includes(q)
          );
          if (!inRole && !inSummary && !inTurns) return false;
        }
        if (roleFilter !== "All" && r.role !== roleFilter) return false;
        if (pressureFilter !== "All" && r.pressureMode !== pressureFilter) return false;
        if (
          categoryFilter !== "All" &&
          !r.turns.some((t) => t.category === categoryFilter)
        ) {
          return false;
        }
        if (dateFilter !== "All") {
          const ageMs = now - new Date(r.createdAt).getTime();
          const day = 1000 * 60 * 60 * 24;
          if (dateFilter === "7d" && ageMs > 7 * day) return false;
          if (dateFilter === "30d" && ageMs > 30 * day) return false;
          if (dateFilter === "90d" && ageMs > 90 * day) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "newest") {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (sortBy === "oldest") {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        if (sortBy === "highest") {
          return (b.overallScore ?? -1) - (a.overallScore ?? -1);
        }
        return (a.overallScore ?? 999) - (b.overallScore ?? 999);
      });
  }, [
    allReviews,
    searchQuery,
    roleFilter,
    pressureFilter,
    categoryFilter,
    dateFilter,
    sortBy,
  ]);

  useEffect(() => {
    if (requestedId && allReviews.some((r) => r.id === requestedId)) {
      setSelectedReviewId(requestedId);
      setQuestionIndex(0);
      return;
    }
    if (
      filteredReviews.length > 0 &&
      (!selectedReviewId || !filteredReviews.some((r) => r.id === selectedReviewId))
    ) {
      setSelectedReviewId(filteredReviews[0].id);
      setQuestionIndex(0);
    } else if (filteredReviews.length === 0) {
      setSelectedReviewId(null);
    }
  }, [filteredReviews, requestedId, allReviews, selectedReviewId]);

  const selectedReview =
    filteredReviews.find((r) => r.id === selectedReviewId) || null;

  const currentTurn = selectedReview
    ? selectedReview.turns[
        Math.min(questionIndex, Math.max(0, selectedReview.turns.length - 1))
      ]
    : null;

  // Summary metrics
  const totalInterviews = allReviews.length;
  const totalQuestionsAnswered = allReviews.reduce(
    (sum, r) => sum + r.questionsAnswered,
    0
  );
  const scoredReviews = allReviews.filter((r) => typeof r.overallScore === "number");
  const averageScore =
    scoredReviews.length > 0
      ? Math.round(
          scoredReviews.reduce((sum, r) => sum + (r.overallScore || 0), 0) /
            scoredReviews.length
        )
      : null;
  const uniqueAreasCount = new Set(
    allReviews.flatMap((r) => r.areasToImprove)
  ).size;
  const hasOnlyOrIncludesDemo = allReviews.some((r) => r.isDemoData);

  const handleDeleteSingle = async () => {
    if (!deleteTargetId) return;
    if (deleteTargetId.startsWith("demo-")) {
      const updatedProfile = { ...profile, showDemoData: false };
      saveUserProfile(updatedProfile);
      setProfile(updatedProfile);
      onProfileUpdated();
    } else {
      await removeReviewById(deleteTargetId);
      setUserReviews((prev) => prev.filter((r) => r.id !== deleteTargetId));
    }
    setDeleteTargetId(null);
  };

  const handleDeleteAll = async () => {
    await clearAllUserReviews();
    setUserReviews([]);
    if (profile.showDemoData) {
      const updatedProfile = { ...profile, showDemoData: false };
      saveUserProfile(updatedProfile);
      setProfile(updatedProfile);
      onProfileUpdated();
    }
    setConfirmDeleteAll(false);
  };

  const handlePracticeQuestionAgain = () => {
    if (!selectedReview || !currentTurn) return;
    const current = loadInterviewConfig();
    saveInterviewConfig({
      ...current,
      desiredJobRole: selectedReview.role,
      pressureMode: selectedReview.pressureMode,
      focusQuestion: {
        question: currentTurn.question,
        category: (currentTurn.category as QuestionCategory) || "Technical",
      },
    });
    navigate("/call");
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#09090B] py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
              Your Interview Reviews
            </h1>
            <p className="mt-2 text-sm text-[#B8AEB2] sm:text-base max-w-2xl">
              Every answer is an opportunity to get better. Review your performance and understand where to improve.
            </p>
          </div>
          <Link
            to="/setup"
            className="inline-flex items-center justify-center rounded-xl bg-[#B5122B] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#E11D3F] transition-colors"
          >
            Start New Practice
          </Link>
        </div>

        {/* 4 Summary Cards */}
        <section aria-label="Performance Summary">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-5">
              <div className="flex items-center justify-between text-xs text-[#B8AEB2]">
                <span>1. Total Interviews</span>
                <FileText className="h-4 w-4 text-[#797177]" />
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-white tabular-nums">
                {totalInterviews}
              </p>
              <p className="mt-1 text-[11px] text-[#797177]">
                {hasOnlyOrIncludesDemo ? "Includes DEMO DATA" : "Saved sessions"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-5">
              <div className="flex items-center justify-between text-xs text-[#B8AEB2]">
                <span>2. Questions Answered</span>
                <MessageSquare className="h-4 w-4 text-[#797177]" />
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-white tabular-nums">
                {totalQuestionsAnswered}
              </p>
              <p className="mt-1 text-[11px] text-[#797177]">
                {hasOnlyOrIncludesDemo ? "Includes DEMO DATA" : "Across all sessions"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#B5122B] bg-[#21191E] p-5">
              <div className="flex items-center justify-between text-xs text-[#B8AEB2]">
                <span>3. Average Score</span>
                <Award className="h-4 w-4 text-[#E11D3F]" />
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-white tabular-nums">
                {averageScore !== null ? `${averageScore}%` : "—"}
              </p>
              <p className="mt-1 text-[11px] text-[#E11D3F]">
                {hasOnlyOrIncludesDemo ? "Includes DEMO DATA" : "Evaluated responses"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-5">
              <div className="flex items-center justify-between text-xs text-[#B8AEB2]">
                <span>4. Areas to Improve</span>
                <AlertTriangle className="h-4 w-4 text-[#797177]" />
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-white tabular-nums">
                {uniqueAreasCount}
              </p>
              <p className="mt-1 text-[11px] text-[#797177]">
                Distinct focus themes
              </p>
            </div>
          </div>
        </section>

        {/* Search & Filters */}
        <section className="rounded-2xl border border-[#34252B] bg-[#181316] p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#797177]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search interviews, roles, or questions..."
                className="w-full rounded-xl border border-[#34252B] bg-[#110D10] py-2.5 pl-10 pr-3 text-sm text-white placeholder-[#797177] focus:border-[#B5122B] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-3 py-2.5 text-sm text-white focus:border-[#B5122B] focus:outline-none"
              >
                {roleOptions.map((r) => (
                  <option key={r} value={r}>
                    {r === "All" ? "All Roles" : r}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by pressure mode"
                value={pressureFilter}
                onChange={(e) => setPressureFilter(e.target.value)}
                className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-3 py-2.5 text-sm text-white focus:border-[#B5122B] focus:outline-none"
              >
                <option value="All">All Pressures</option>
                <option value="Friendly">Friendly</option>
                <option value="Strict">Strict</option>
                <option value="Rushed">Rushed</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-3 py-2.5 text-sm text-white focus:border-[#B5122B] focus:outline-none"
              >
                <option value="All">All Categories</option>
                <option value="Introduction">Introduction</option>
                <option value="Technical">Technical</option>
                <option value="Behavioural">Behavioural</option>
                <option value="Situational">Situational</option>
                <option value="HR Basics">HR Basics</option>
                <option value="Career Goals">Career Goals</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Date range"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-3 py-2.5 text-sm text-white focus:border-[#B5122B] focus:outline-none"
              >
                <option value="All">All Dates</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 3 Months</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#34252B]/70 pt-3 text-xs">
            <div className="flex items-center gap-3 text-[#B8AEB2]">
              <span>
                Showing <strong className="text-white">{filteredReviews.length}</strong>{" "}
                {filteredReviews.length === 1 ? "interview" : "interviews"}
              </span>
              {!profile.showDemoData && (
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...profile, showDemoData: true };
                    saveUserProfile(next);
                    setProfile(next);
                    onProfileUpdated();
                  }}
                  className="text-[#E11D3F] hover:underline"
                >
                  Load DEMO DATA samples
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="sort-reviews" className="text-[#797177]">
                Sort:
              </label>
              <select
                id="sort-reviews"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as "newest" | "oldest" | "highest" | "lowest"
                  )
                }
                className="rounded-lg border border-[#34252B] bg-[#110D10] px-2.5 py-1.5 text-xs text-white focus:border-[#B5122B] focus:outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="highest">Highest Score</option>
                <option value="lowest">Lowest Score</option>
              </select>

              {allReviews.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAll(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#34252B] bg-[#110D10] px-3 py-1.5 text-xs font-medium text-[#B8AEB2] hover:border-[#E11D3F] hover:text-[#E11D3F]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete All Reviews</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Main Content: Empty State OR Review List + Detailed Inspector */}
        {loading ? (
          <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-12 text-center text-sm text-[#B8AEB2]">
            Loading your interview reviews...
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-12 text-center space-y-4">
            <BarChart2 className="mx-auto h-10 w-10 text-[#797177]" />
            <h2 className="font-display text-xl font-semibold text-white">
              No interviews reviewed yet.
            </h2>
            <p className="mx-auto max-w-md text-sm text-[#B8AEB2]">
              Complete your first practice interview to see personalised coaching hints and transcripts here.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/setup"
                className="rounded-xl bg-[#B5122B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#E11D3F]"
              >
                Start Practicing
              </Link>
              {!profile.showDemoData && (
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...profile, showDemoData: true };
                    saveUserProfile(next);
                    setProfile(next);
                    onProfileUpdated();
                  }}
                  className="rounded-xl border border-[#34252B] bg-[#110D10] px-5 py-2.5 text-sm font-medium text-[#B8AEB2] hover:text-white"
                >
                  Inspect DEMO DATA
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left List Column */}
            <div className="lg:col-span-5 space-y-4">
              {filteredReviews.map((review) => {
                const isSelected = selectedReview?.id === review.id;
                return (
                  <div
                    key={review.id}
                    className={`rounded-2xl border p-5 transition-all ${
                      isSelected
                        ? "border-[#E11D3F] bg-[#21191E]"
                        : "border-[#34252B] bg-[#181316] hover:border-[#650D20]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-base font-semibold text-white">
                            {review.role}
                          </h3>
                          {review.isDemoData && (
                            <span className="text-[10px] font-semibold tracking-wider text-amber-400">
                              DEMO DATA
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#797177]">
                          {formatDate(review.createdAt)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(review.id)}
                        aria-label={`Delete ${review.role} review`}
                        className="rounded-lg p-1.5 text-[#797177] hover:bg-[#110D10] hover:text-[#E11D3F]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#B8AEB2]">
                      <span>Pressure: <strong className="text-white">{review.pressureMode}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        Questions: <strong className="text-white">{review.questionsAnswered}/{review.totalQuestions}</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        Score:{" "}
                        <strong className="text-[#E11D3F]">
                          {review.overallScore !== null ? `${review.overallScore}%` : "N/A"}
                        </strong>
                      </span>
                    </div>

                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedReviewId(review.id);
                          setQuestionIndex(0);
                        }}
                        className={`w-full rounded-xl py-2 text-xs font-semibold transition-colors ${
                          isSelected
                            ? "bg-[#B5122B] text-white"
                            : "border border-[#34252B] bg-[#110D10] text-white hover:border-[#B5122B]"
                        }`}
                      >
                        {isSelected ? "Viewing Review" : "View Review"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right Detailed Feedback Inspector */}
            {selectedReview && (
              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-6 sm:p-7 space-y-6">
                  {/* Header */}
                  <div className="flex flex-col gap-4 border-b border-[#34252B] pb-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h2 className="font-display text-xl font-bold text-white">
                          {selectedReview.role}
                        </h2>
                        {selectedReview.isDemoData && (
                          <span className="text-[11px] font-semibold tracking-wider text-amber-400">
                            DEMO DATA
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#B8AEB2]">
                        {formatDate(selectedReview.createdAt)} · {selectedReview.pressureMode} Mode ·{" "}
                        {selectedReview.mode === "live" ? "Bolna Live Call" : "Demo Browser Voice"}
                        {selectedReview.preferredLanguage
                          ? ` · ${selectedReview.preferredLanguage}`
                          : ""}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-2.5 text-right">
                      <p className="text-[11px] text-[#797177]">Overall performance</p>
                      <p className="font-display text-2xl font-bold text-emerald-400 tabular-nums">
                        {selectedReview.overallScore !== null
                          ? `${selectedReview.overallScore}%`
                          : "Unscored"}
                      </p>
                    </div>
                  </div>

                  {/* Overall Summary */}
                  {selectedReview.overallSummary && (
                    <div className="rounded-xl border border-[#34252B] bg-[#110D10] p-4">
                      <p className="text-xs font-semibold text-[#B8AEB2] mb-1">
                        Session Summary
                      </p>
                      <p className="text-sm leading-relaxed text-white/90">
                        {selectedReview.overallSummary}
                      </p>
                    </div>
                  )}

                  {/* Question Navigator */}
                  {currentTurn && (
                    <div className="space-y-5">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-white tabular-nums">
                            Current Question {questionIndex + 1} / {selectedReview.turns.length}
                          </p>
                          <p className="text-xs text-[#797177]">
                            Category: {currentTurn.category}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setQuestionIndex((i) => Math.max(0, i - 1))
                            }
                            disabled={questionIndex === 0}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#34252B] bg-[#110D10] px-3 py-1.5 text-xs font-medium text-white hover:border-[#B5122B] disabled:opacity-40"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                            <span>Previous Question</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setQuestionIndex((i) =>
                                Math.min(selectedReview.turns.length - 1, i + 1)
                              )
                            }
                            disabled={questionIndex >= selectedReview.turns.length - 1}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#B5122B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E11D3F] disabled:opacity-40"
                          >
                            <span>Next Question</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Question */}
                      <div className="rounded-xl border border-[#34252B] bg-[#110D10] p-4">
                        <p className="text-[11px] font-medium text-[#797177] mb-1.5">
                          Interviewer&apos;s Question
                        </p>
                        <p className="font-display text-base font-semibold text-white leading-relaxed">
                          {currentTurn.question}
                        </p>
                      </div>

                      {/* Candidate Response & Transcript */}
                      <div className="rounded-xl border border-[#34252B] bg-[#110D10] p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-medium text-[#797177]">
                            Your Response
                          </p>
                          {selectedReview.transcriptConsented && selectedReview.fullTranscript ? (
                            <button
                              type="button"
                              onClick={() => setTranscriptOpen(true)}
                              className="text-xs font-medium text-[#E11D3F] hover:underline"
                            >
                              View Full Transcript
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#797177]">
                              Transcript not stored (privacy choice)
                            </span>
                          )}
                        </div>
                        <p className="text-sm leading-relaxed text-[#B8AEB2]">
                          {currentTurn.answer}
                        </p>
                      </div>

                      {/* Evaluation Score & Explanation */}
                      {currentTurn.evaluation && (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3">
                            <div>
                              <p className="text-xs font-semibold text-white">
                                Answer Score &amp; Rationale
                              </p>
                              <p className="mt-1 text-xs text-[#B8AEB2]">
                                {currentTurn.evaluation.scoringExplanation}
                              </p>
                            </div>
                            <span className="ml-4 shrink-0 font-display text-lg font-bold text-[#E11D3F] tabular-nums">
                              {currentTurn.evaluation.score !== null
                                ? `${currentTurn.evaluation.score}%`
                                : "N/A"}
                            </span>
                          </div>

                          {/* What You Did Well */}
                          <div className="rounded-xl border border-[#34252B] bg-[#110D10] p-4">
                            <p className="flex items-center gap-2 text-xs font-semibold text-emerald-400 mb-1.5">
                              <CheckCircle2 className="h-4 w-4" />
                              <span>What You Did Well</span>
                            </p>
                            <p className="text-sm leading-relaxed text-white/90">
                              {currentTurn.evaluation.strength}
                            </p>
                          </div>

                          {/* Coaching Hints */}
                          <div className="rounded-xl border border-[#34252B] bg-[#110D10] p-4 space-y-3">
                            <p className="text-xs font-semibold text-white">
                              Coaching Hints
                            </p>
                            <div className="space-y-2.5">
                              {currentTurn.evaluation.hints.map((hint, idx) => (
                                <div
                                  key={idx}
                                  className="grid grid-cols-1 gap-1 sm:grid-cols-12 sm:gap-3 border-t border-[#34252B]/60 pt-2.5 first:border-t-0 first:pt-0"
                                >
                                  <span className="sm:col-span-3 text-xs font-semibold text-[#E11D3F]">
                                    {hint.label}
                                  </span>
                                  <p className="sm:col-span-9 text-xs leading-relaxed text-[#B8AEB2]">
                                    {hint.text}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Bottom Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#34252B] pt-4">
                        <button
                          type="button"
                          onClick={handlePracticeQuestionAgain}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#B5122B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#E11D3F]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Practice This Question Again</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTargetId(selectedReview.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-2.5 text-xs font-medium text-[#B8AEB2] hover:border-[#E11D3F] hover:text-[#E11D3F]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete Review</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Full Transcript Modal */}
      {transcriptOpen && selectedReview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-[#34252B] bg-[#181316] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#34252B] pb-3 mb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Full Interview Transcript · {selectedReview.role}
                </h3>
                <p className="text-xs text-[#797177]">
                  {formatDate(selectedReview.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTranscriptOpen(false)}
                className="rounded-lg p-1.5 text-[#B8AEB2] hover:bg-[#21191E] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto rounded-xl border border-[#34252B] bg-[#110D10] p-4 text-sm leading-relaxed text-[#B8AEB2] whitespace-pre-wrap">
              {selectedReview.fullTranscript || "No transcript stored."}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setTranscriptOpen(false)}
                className="rounded-xl bg-[#B5122B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#E11D3F]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Confirmation */}
      <ConfirmModal
        isOpen={Boolean(deleteTargetId)}
        title="Delete this review?"
        message={
          deleteTargetId?.startsWith("demo-")
            ? "This will hide DEMO DATA samples from your Review and Progress views. You can re-enable them anytime in Settings."
            : "This interview review and its stored coaching feedback will be permanently removed."
        }
        confirmLabel="Delete Review"
        onConfirm={handleDeleteSingle}
        onCancel={() => setDeleteTargetId(null)}
      />

      {/* Delete All Confirmation */}
      <ConfirmModal
        isOpen={confirmDeleteAll}
        title="Delete all reviews?"
        message="This will permanently clear all saved practice interview reviews and hide demo samples."
        confirmLabel="Delete All Reviews"
        onConfirm={handleDeleteAll}
        onCancel={() => setConfirmDeleteAll(false)}
      />
    </div>
  );
};
