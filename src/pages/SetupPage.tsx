import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  GraduationCap,
  Target,
  Briefcase,
  Gauge,
  ListChecks,
  Phone,
  Code2,
  TrendingUp,
  Palette,
  BookOpen,
  HeartPulse,
  Landmark,
  Rocket,
  Sliders,
  HeartHandshake,
  ShieldAlert,
  Zap,
  Check,
  AlertCircle,
  Info,
  Minus,
  Plus,
} from "lucide-react";
import {
  InterviewConfig,
  InterviewLanguage,
  PressureMode,
  QuestionCategory,
  RoleCategory,
} from "../types/vanta";
import { loadInterviewConfig, saveInterviewConfig } from "../utils/storage";

const STEPS = [
  { id: 1, label: "Education", icon: GraduationCap },
  { id: 2, label: "Career Goals", icon: Target },
  { id: 3, label: "Role", icon: Briefcase },
  { id: 4, label: "Pressure Mode", icon: Gauge },
  { id: 5, label: "Question Categories", icon: ListChecks },
  { id: 6, label: "Call Preferences", icon: Phone },
];

const ROLE_CARDS: { value: RoleCategory; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: "Technology", icon: Code2 },
  { value: "Business", icon: TrendingUp },
  { value: "Creative", icon: Palette },
  { value: "Teaching", icon: BookOpen },
  { value: "Healthcare", icon: HeartPulse },
  { value: "Government Exams", icon: Landmark },
  { value: "Startups", icon: Rocket },
  { value: "Other / Custom", icon: Sliders },
];

const PRESSURE_MODES: {
  value: PressureMode;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    value: "Friendly",
    desc: "Supportive and conversational interviewer who helps you build natural flow.",
    icon: HeartHandshake,
  },
  {
    value: "Strict",
    desc: "Direct and challenging interviewer who probes vague claims for specifics.",
    icon: ShieldAlert,
  },
  {
    value: "Rushed",
    desc: "Faster-paced interviewer that tests concise answers and quick thinking.",
    icon: Zap,
  },
];

const QUESTION_CATEGORIES: QuestionCategory[] = [
  "Introduction",
  "Background",
  "Technical",
  "Behavioural",
  "Situational",
  "HR Basics",
  "Career Goals",
  "Curveball Questions",
  "Questions for the Interviewer",
];

const COUNTRY_CODES = [
  { code: "+91", label: "+91 (IN)" },
  { code: "+1", label: "+1 (US/CA)" },
  { code: "+44", label: "+44 (UK)" },
  { code: "+61", label: "+61 (AU)" },
  { code: "+65", label: "+65 (SG)" },
  { code: "+49", label: "+49 (DE)" },
  { code: "+971", label: "+971 (UAE)" },
];

export const SetupPage: React.FC = () => {
  const navigate = useNavigate();
  const [config, setConfig] = useState<InterviewConfig>(() => {
    const loaded = loadInterviewConfig();
    // Always enforce unchecked-by-default explicit consents on fresh setup entry
    return { ...loaded, callConsent: false, transcriptConsent: false };
  });
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof InterviewConfig>(
    key: K,
    value: InterviewConfig[K]
  ) => {
    setConfig((prev) => {
      const next = { ...prev, [key]: value };
      saveInterviewConfig(next);
      return next;
    });
    if (errors[key as string]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[key as string];
        return copy;
      });
    }
  };

  const toggleCategory = (cat: QuestionCategory) => {
    setConfig((prev) => {
      const exists = prev.questionCategories.includes(cat);
      const updated = exists
        ? prev.questionCategories.filter((c) => c !== cat)
        : [...prev.questionCategories, cat];
      const next = { ...prev, questionCategories: updated };
      saveInterviewConfig(next);
      return next;
    });
    if (errors.questionCategories) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.questionCategories;
        return copy;
      });
    }
  };

  const validateStep = (step: number): boolean => {
    const nextErrors: Record<string, string> = {};

    if (step === 1) {
      if (!config.studied.trim()) {
        nextErrors.studied = "Please enter what you studied or your primary field.";
      }
      if (!config.educationType) {
        nextErrors.educationType = "Please select an education type.";
      }
      if (!config.experienceLevel) {
        nextErrors.experienceLevel = "Please select your experience level.";
      }
    }

    if (step === 2) {
      if (!config.desiredJobRole.trim()) {
        nextErrors.desiredJobRole = "Please enter your desired job role.";
      }
      if (!config.careerGoals.trim()) {
        nextErrors.careerGoals = "Please share what you are looking forward to in this role.";
      }
      if (!config.interviewType) {
        nextErrors.interviewType = "Please select an interview type.";
      }
    }

    if (step === 3) {
      if (config.role === "Other / Custom" && !config.customRole.trim()) {
        nextErrors.customRole = "Please enter your custom role title.";
      }
    }

    if (step === 5) {
      if (config.questionCategories.length === 0) {
        nextErrors.questionCategories = "Select at least one question category.";
      }
    }

    if (step === 6) {
      const digitsOnly = config.phoneNumber.replace(/\D/g, "");
      if (config.callbackPreference !== "Web Voice Only") {
        if (!digitsOnly || digitsOnly.length < 7 || digitsOnly.length > 14) {
          nextErrors.phoneNumber =
            "Enter a valid phone number (7–14 digits) for Bolna AI outbound call preferences.";
        }
      } else if (digitsOnly.length > 0 && (digitsOnly.length < 7 || digitsOnly.length > 14)) {
        nextErrors.phoneNumber = "Phone number must be 7–14 digits when provided.";
      }

      if (!config.callConsent) {
        nextErrors.callConsent =
          "Explicit consent is required to start the AI voice interview experience.";
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = () => {
    if (!validateStep(currentStep)) return;
    if (currentStep < 6) {
      setCurrentStep((s) => s + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setErrors({});
      setCurrentStep((s) => s - 1);
    }
  };

  const handleStepClick = (targetStep: number) => {
    if (targetStep <= currentStep) {
      setErrors({});
      setCurrentStep(targetStep);
      return;
    }
    // Validate sequential steps up to target
    for (let s = currentStep; s < targetStep; s++) {
      if (!validateStep(s)) return;
    }
    setCurrentStep(targetStep);
  };

  const handleStartInterview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(6)) return;
    // Also sanity-check earlier steps in case user jumped or cleared
    if (!config.studied.trim()) {
      setCurrentStep(1);
      validateStep(1);
      return;
    }
    if (!config.desiredJobRole.trim() || !config.careerGoals.trim()) {
      setCurrentStep(2);
      validateStep(2);
      return;
    }
    saveInterviewConfig(config);
    navigate("/call");
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#09090B] py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-4xl">
        {/* Page Heading */}
        <div className="text-center mb-10">
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Interview Setup
          </h1>
          <p className="mt-2 text-sm text-[#B8AEB2] sm:text-base">
            Configure your practice interview for the best experience.
          </p>
        </div>

        {/* 6-Step Horizontal Stepper */}
        <nav aria-label="Setup progress" className="mb-8">
          <ol className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {STEPS.map((step) => {
              const Icon = step.icon;
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => handleStepClick(step.id)}
                    className="group flex w-full flex-col items-center text-center focus-visible:outline-none"
                  >
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-full border transition-all ${
                        isActive
                          ? "border-[#E11D3F] bg-[#B5122B] text-white shadow-[0_0_20px_rgba(225,29,63,0.45)]"
                          : isCompleted
                          ? "border-[#B5122B] bg-[#650D20]/40 text-[#E11D3F]"
                          : "border-[#34252B] bg-[#181316] text-[#797177] group-hover:border-[#650D20] group-hover:text-white"
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </div>
                    <span
                      className={`mt-2 text-xs font-medium leading-tight ${
                        isActive
                          ? "text-white"
                          : isCompleted
                          ? "text-[#B8AEB2]"
                          : "text-[#797177]"
                      }`}
                    >
                      {step.id}. {step.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Wizard Container Card */}
        <form
          onSubmit={handleStartInterview}
          className="rounded-2xl border border-[#34252B] bg-[#181316] p-6 sm:p-8 shadow-2xl"
        >
          {/* STEP 1: EDUCATION */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  1. Education Background
                </h2>
                <p className="mt-1 text-xs text-[#B8AEB2]">
                  Helps the AI interviewer tailor terminology and expectations to your foundation.
                </p>
              </div>

              <div>
                <label
                  htmlFor="studied-input"
                  className="block text-xs font-medium text-[#B8AEB2] mb-2"
                >
                  What did you study? <span className="text-[#E11D3F]">*</span>
                </label>
                <input
                  id="studied-input"
                  type="text"
                  value={config.studied}
                  onChange={(e) => updateField("studied", e.target.value)}
                  placeholder="e.g. Computer Science, Business Administration, Visual Design"
                  className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3 text-sm text-white placeholder-[#797177] focus:border-[#B5122B] focus:outline-none"
                />
                {errors.studied && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#E11D3F]">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.studied}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="education-type"
                    className="block text-xs font-medium text-[#B8AEB2] mb-2"
                  >
                    Education type <span className="text-[#E11D3F]">*</span>
                  </label>
                  <select
                    id="education-type"
                    value={config.educationType}
                    onChange={(e) => updateField("educationType", e.target.value)}
                    className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3 text-sm text-white focus:border-[#B5122B] focus:outline-none"
                  >
                    <option value="Bachelor's Degree">Bachelor&apos;s Degree</option>
                    <option value="Master's Degree">Master&apos;s Degree</option>
                    <option value="PhD / Doctorate">PhD / Doctorate</option>
                    <option value="Associate Degree / Diploma">Associate Degree / Diploma</option>
                    <option value="Bootcamp / Self-Taught">Bootcamp / Self-Taught</option>
                    <option value="High School / Pre-University">High School / Pre-University</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="experience-level"
                    className="block text-xs font-medium text-[#B8AEB2] mb-2"
                  >
                    Experience level <span className="text-[#E11D3F]">*</span>
                  </label>
                  <select
                    id="experience-level"
                    value={config.experienceLevel}
                    onChange={(e) => updateField("experienceLevel", e.target.value)}
                    className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3 text-sm text-white focus:border-[#B5122B] focus:outline-none"
                  >
                    <option value="Student / Fresher">Student / Fresher</option>
                    <option value="0–1 Years">0–1 Years</option>
                    <option value="1–3 Years">1–3 Years</option>
                    <option value="3–5 Years">3–5 Years</option>
                    <option value="5+ Years">5+ Years</option>
                    <option value="Lead / Executive">Lead / Executive</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: CAREER GOALS */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  2. Career Goals
                </h2>
                <p className="mt-1 text-xs text-[#B8AEB2]">
                  Define the specific position and interview format you are targeting.
                </p>
              </div>

              <div>
                <label
                  htmlFor="desired-role"
                  className="block text-xs font-medium text-[#B8AEB2] mb-2"
                >
                  Desired job role <span className="text-[#E11D3F]">*</span>
                </label>
                <input
                  id="desired-role"
                  type="text"
                  value={config.desiredJobRole}
                  onChange={(e) => updateField("desiredJobRole", e.target.value)}
                  placeholder="e.g. Frontend Engineer, Product Manager, Financial Analyst"
                  className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3 text-sm text-white placeholder-[#797177] focus:border-[#B5122B] focus:outline-none"
                />
                {errors.desiredJobRole && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#E11D3F]">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.desiredJobRole}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="career-goals"
                  className="block text-xs font-medium text-[#B8AEB2] mb-2"
                >
                  What are you looking forward to? <span className="text-[#E11D3F]">*</span>
                </label>
                <textarea
                  id="career-goals"
                  rows={3}
                  value={config.careerGoals}
                  onChange={(e) => updateField("careerGoals", e.target.value)}
                  placeholder="e.g. Moving into high-ownership product engineering and sharpening system design explanations under pressure."
                  className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3 text-sm text-white placeholder-[#797177] focus:border-[#B5122B] focus:outline-none"
                />
                {errors.careerGoals && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#E11D3F]">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.careerGoals}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="interview-type"
                  className="block text-xs font-medium text-[#B8AEB2] mb-2"
                >
                  Interview type <span className="text-[#E11D3F]">*</span>
                </label>
                <select
                  id="interview-type"
                  value={config.interviewType}
                  onChange={(e) => updateField("interviewType", e.target.value)}
                  className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3 text-sm text-white focus:border-[#B5122B] focus:outline-none"
                >
                  <option value="Mixed (Technical + Behavioural)">Mixed (Technical + Behavioural)</option>
                  <option value="Technical Deep Dive">Technical Deep Dive</option>
                  <option value="Behavioural & Leadership">Behavioural &amp; Leadership</option>
                  <option value="Case & Analytical">Case &amp; Analytical</option>
                  <option value="HR & Screening Call">HR &amp; Screening Call</option>
                  <option value="Rapid Fire">Rapid Fire</option>
                </select>
              </div>
            </div>
          )}

          {/* STEP 3: ROLE SELECTION */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  3. Role Selection
                </h2>
                <p className="mt-1 text-xs text-[#B8AEB2]">
                  Pick your domain track or enter a custom role specialization.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                {ROLE_CARDS.map((item) => {
                  const Icon = item.icon;
                  const selected = config.role === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => updateField("role", item.value)}
                      className={`flex flex-col items-start rounded-xl border p-4 text-left transition-all ${
                        selected
                          ? "border-[#E11D3F] bg-[#650D20]/30 shadow-[0_0_18px_rgba(181,18,43,0.22)]"
                          : "border-[#34252B] bg-[#110D10] hover:border-[#650D20] hover:bg-[#21191E]"
                      }`}
                    >
                      <div
                        className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border ${
                          selected
                            ? "border-[#E11D3F]/60 bg-[#B5122B]/30 text-[#E11D3F]"
                            : "border-[#34252B] bg-[#181316] text-[#B8AEB2]"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-sm font-medium text-white">
                        {item.value}
                      </span>
                    </button>
                  );
                })}
              </div>

              {config.role === "Other / Custom" && (
                <div>
                  <label
                    htmlFor="custom-role"
                    className="block text-xs font-medium text-[#B8AEB2] mb-2"
                  >
                    Custom role title <span className="text-[#E11D3F]">*</span>
                  </label>
                  <input
                    id="custom-role"
                    type="text"
                    value={config.customRole}
                    onChange={(e) => updateField("customRole", e.target.value)}
                    placeholder="e.g. Aerospace Systems Engineer, Culinary Director"
                    className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3 text-sm text-white placeholder-[#797177] focus:border-[#B5122B] focus:outline-none"
                  />
                  {errors.customRole && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#E11D3F]">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {errors.customRole}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* STEP 4: PRESSURE MODE */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  4. Interview Pressure
                </h2>
                <p className="mt-1 text-xs text-[#B8AEB2]">
                  Select how demanding the AI interviewer should be during questioning and follow-ups.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {PRESSURE_MODES.map((item) => {
                  const Icon = item.icon;
                  const selected = config.pressureMode === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => updateField("pressureMode", item.value)}
                      className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-all ${
                        selected
                          ? "border-[#E11D3F] bg-[#650D20]/30 shadow-[0_0_24px_rgba(181,18,43,0.25)]"
                          : "border-[#34252B] bg-[#110D10] hover:border-[#650D20] hover:bg-[#21191E]"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <Icon
                            className={`h-5 w-5 ${
                              selected ? "text-[#E11D3F]" : "text-[#B8AEB2]"
                            }`}
                          />
                          {selected && (
                            <span className="text-[11px] font-semibold text-[#E11D3F]">
                              Selected
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-base font-semibold text-white">
                          {item.value}
                        </h3>
                        <p className="mt-2 text-xs leading-relaxed text-[#B8AEB2]">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 5: QUESTION CATEGORIES */}
          {currentStep === 5 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  5. Question Categories
                </h2>
                <p className="mt-1 text-xs text-[#B8AEB2]">
                  Choose one or more categories to include in your interview round.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                {QUESTION_CATEGORIES.map((category) => {
                  const selected = config.questionCategories.includes(category);
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => toggleCategory(category)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all ${
                        selected
                          ? "border-[#E11D3F] bg-[#650D20]/40 text-white"
                          : "border-[#34252B] bg-[#110D10] text-[#B8AEB2] hover:border-[#650D20] hover:text-white"
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          selected
                            ? "border-[#E11D3F] bg-[#B5122B] text-white"
                            : "border-[#34252B]"
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                      <span>{category}</span>
                    </button>
                  );
                })}
              </div>

              {errors.questionCategories && (
                <p className="flex items-center gap-1.5 text-xs text-[#E11D3F]">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {errors.questionCategories}
                </p>
              )}
            </div>
          )}

          {/* STEP 6: CALL PREFERENCES & EXPLICIT CONSENTS */}
          {currentStep === 6 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  6. Call Preferences &amp; Consent
                </h2>
                <p className="mt-1 text-xs text-[#B8AEB2]">
                  No call is ever placed automatically. Configure your session mode, question count, and privacy permissions.
                </p>
              </div>

              {/* Phone & Callback */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="phone-number"
                    className="block text-xs font-medium text-[#B8AEB2] mb-2"
                  >
                    Phone number (with country code)
                  </label>
                  <div className="flex gap-2">
                    <select
                      aria-label="Country code"
                      value={config.countryCode}
                      onChange={(e) => updateField("countryCode", e.target.value)}
                      className="w-28 shrink-0 rounded-xl border border-[#34252B] bg-[#110D10] px-3 py-2.5 text-sm text-white focus:border-[#B5122B] focus:outline-none"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      id="phone-number"
                      type="tel"
                      value={config.phoneNumber}
                      onChange={(e) => updateField("phoneNumber", e.target.value)}
                      placeholder="9876543210"
                      className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-2.5 text-sm text-white placeholder-[#797177] focus:border-[#B5122B] focus:outline-none tabular-nums"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#797177]">
                    Required for Live Mode outbound Bolna AI phone calls; optional for browser Demo Mode.
                  </p>
                  {errors.phoneNumber && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#E11D3F]">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {errors.phoneNumber}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="callback-pref"
                    className="block text-xs font-medium text-[#B8AEB2] mb-2"
                  >
                    Call / Session Preference
                  </label>
                  <select
                    id="callback-pref"
                    value={config.callbackPreference}
                    onChange={(e) =>
                      updateField(
                        "callbackPreference",
                        e.target.value as InterviewConfig["callbackPreference"]
                      )
                    }
                    className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-2.5 text-sm text-white focus:border-[#B5122B] focus:outline-none"
                  >
                    <option value="Web Voice Only">Web Voice Only (Demo / Browser Mic)</option>
                    <option value="Immediate">Live Bolna Call — Start On My Click</option>
                    <option value="In 15 Minutes">Preferred Window — Within 15 Mins (Manual Trigger)</option>
                    <option value="Scheduled Window">Preferred Window — Evening Slot (Manual Trigger)</option>
                  </select>
                </div>
              </div>

              {/* Preferred Interview Language */}
              <div>
                <label
                  htmlFor="preferred-language"
                  className="block text-xs font-medium text-[#B8AEB2] mb-2"
                >
                  Preferred Interview Language
                </label>
                <select
                  id="preferred-language"
                  value={config.preferredLanguage || "English"}
                  onChange={(e) =>
                    updateField(
                      "preferredLanguage",
                      e.target.value as InterviewLanguage
                    )
                  }
                  className="w-full rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-2.5 text-sm text-white focus:border-[#B5122B] focus:outline-none"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi (हिन्दी)</option>
                  <option value="Hinglish (English + Hindi)">
                    Hinglish (English + Hindi · Bilingual Switching)
                  </option>
                </select>
                <p className="mt-1.5 text-[11px] text-[#797177]">
                  Passed to your Bolna AI phone agent and Gemini interviewer/feedback engine. You can also switch between English and Hindi naturally during a live call.
                </p>
              </div>

              {/* Question Count & Retry Weak Answers */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3">
                  <div>
                    <span className="block text-sm font-medium text-white">
                      Number of questions
                    </span>
                    <span className="block text-xs text-[#797177]">
                      Configure 1 to 10 questions
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease question count"
                      onClick={() =>
                        updateField("questionCount", Math.max(1, config.questionCount - 1))
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#34252B] bg-[#181316] text-white hover:border-[#B5122B]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center font-mono text-sm font-semibold text-white tabular-nums">
                      {config.questionCount}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase question count"
                      onClick={() =>
                        updateField("questionCount", Math.min(10, config.questionCount + 1))
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#34252B] bg-[#181316] text-white hover:border-[#B5122B]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <label className="flex items-center justify-between rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3 cursor-pointer">
                  <div>
                    <span className="block text-sm font-medium text-white">
                      Retry weak answers
                    </span>
                    <span className="block text-xs text-[#797177]">
                      Allow quick follow-up or retry prompts on brief answers
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.retryWeakAnswers}
                    onChange={(e) => updateField("retryWeakAnswers", e.target.checked)}
                    className="h-4 w-4 accent-[#B5122B]"
                  />
                </label>
              </div>

              {/* Separate Unchecked-by-default Explicit Consents */}
              <div className="space-y-3 rounded-xl border border-[#34252B] bg-[#110D10] p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.callConsent}
                    onChange={(e) => updateField("callConsent", e.target.checked)}
                    className="mt-1 h-4 w-4 shrink-0 accent-[#B5122B]"
                  />
                  <div>
                    <span className="block text-sm font-medium text-white">
                      1. AI-powered interview call consent <span className="text-[#E11D3F]">*</span>
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-[#B8AEB2]">
                      I explicitly consent to initiating an AI interview call when I press Start Interview on the Call Studio page (real outbound Bolna AI phone call in Live Mode, or simulated voice session in Demo Mode). No call is triggered automatically.
                    </span>
                  </div>
                </label>
                {errors.callConsent && (
                  <p className="flex items-center gap-1.5 text-xs text-[#E11D3F] pl-7">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.callConsent}
                  </p>
                )}

                <div className="border-t border-[#34252B]/70 pt-3">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.transcriptConsent}
                      onChange={(e) =>
                        updateField("transcriptConsent", e.target.checked)
                      }
                      className="mt-1 h-4 w-4 shrink-0 accent-[#B5122B]"
                    />
                    <div>
                      <span className="block text-sm font-medium text-white">
                        2. Transcript storage consent (Optional)
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-[#B8AEB2]">
                        I consent to storing the full interview transcript for personalised feedback and progress tracking. If left unchecked, VANTA evaluates your session without saving the raw transcript text.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Privacy notice */}
              <div className="flex items-start gap-3 rounded-xl border border-[#34252B] bg-[#160609]/60 p-4 text-xs leading-relaxed text-[#B8AEB2]">
                <Info className="h-4 w-4 text-[#E11D3F] mt-0.5 shrink-0" />
                <p>
                  <strong className="text-white">Privacy &amp; Control:</strong> VANTA never initiates callbacks after completed or failed sessions. You can delete individual reviews or wipe all stored data anytime from the Review page.
                </p>
              </div>
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="mt-8 flex items-center justify-between border-t border-[#34252B] pt-6">
            <button
              type="button"
              onClick={handleBack}
              disabled={currentStep === 1}
              className="rounded-xl border border-[#34252B] bg-[#110D10] px-5 py-2.5 text-sm font-medium text-[#B8AEB2] transition-colors hover:text-white disabled:opacity-40 disabled:pointer-events-none"
            >
              Back
            </button>

            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-xs text-[#797177] tabular-nums">
                Step {currentStep} of 6
              </span>
              {currentStep < 6 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded-xl bg-[#B5122B] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E11D3F]"
                >
                  Next Step
                </button>
              ) : (
                <button
                  type="submit"
                  className="rounded-xl bg-[#B5122B] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E11D3F] shadow-[0_0_24px_rgba(181,18,43,0.35)]"
                >
                  Start Interview
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
