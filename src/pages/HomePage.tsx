import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Play,
  Pause,
  SlidersHorizontal,
  PhoneCall,
  MessageSquareText,
  TrendingUp,
  Cpu,
  Target,
  ShieldCheck,
  Clock,
  Sparkles,
  BarChart3,
  ArrowRight,
  HeartHandshake,
  ShieldAlert,
  Zap,
} from "lucide-react";
import { SoundwaveVisualizer } from "../components/SoundwaveVisualizer";
import { PressureMode } from "../types/vanta";
import { loadInterviewConfig, saveInterviewConfig } from "../utils/storage";

const SAMPLE_PROMPTS: { mode: PressureMode; question: string; status: string }[] = [
  {
    mode: "Strict",
    question:
      "Tell me about a challenging problem you solved and how you approached it.",
    status: "Interviewer listening",
  },
  {
    mode: "Friendly",
    question:
      "Walk me through a project you are genuinely proud of and your exact role in it.",
    status: "Supportive pace",
  },
  {
    mode: "Rushed",
    question:
      "You have 45 seconds: why should we hire you over another strong finalist?",
    status: "Rapid follow-up",
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [previewPlaying, setPreviewPlaying] = useState(true);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [previewSeconds, setPreviewSeconds] = useState(42);

  useEffect(() => {
    if (!previewPlaying) return;
    const timer = window.setInterval(() => {
      setPreviewSeconds((s) => (s >= 180 ? 15 : s + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [previewPlaying]);

  const activeSample = SAMPLE_PROMPTS[sampleIndex];

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `00:${m}:${s}`;
  };

  const handleSelectPressure = (mode: PressureMode) => {
    const current = loadInterviewConfig();
    saveInterviewConfig({ ...current, pressureMode: mode });
    navigate("/setup");
  };

  return (
    <div className="bg-[#09090B]">
      {/* Hero Section */}
      <section className="relative overflow-hidden vanta-hero-glow border-b border-[#34252B]/60">
        {/* Subtle decorative crimson acoustic curve */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 420"
          fill="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 w-full opacity-45"
        >
          <path
            d="M-60 330C220 260 440 390 760 280C1060 175 1240 245 1500 130"
            stroke="url(#heroCurveGrad)"
            strokeWidth="2.5"
          />
          <path
            d="M-60 360C280 290 520 410 820 305C1100 205 1290 270 1500 175"
            stroke="url(#heroCurveGrad)"
            strokeWidth="1.2"
            opacity="0.55"
          />
          <defs>
            <linearGradient id="heroCurveGrad" x1="0" y1="300" x2="1440" y2="150" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#650D20" stopOpacity="0.1" />
              <stop offset="50%" stopColor="#E11D3F" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#650D20" stopOpacity="0.1" />
            </linearGradient>
          </defs>
        </svg>

        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Left Copy */}
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs font-medium tracking-[0.16em] text-[#B8AEB2]">
                HARD TALK GYM · FIND YOUR VOICE. OWN THE INTERVIEW.
              </p>

              <h1
                className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]"
                style={{ textWrap: "balance" }}
              >
                Your next interview shouldn&apos;t be your{" "}
                <span className="text-[#E11D3F]">first practice</span>.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#B8AEB2] sm:text-lg">
                Build confidence, sharpen your answers and prepare for real interviews with your personal AI interviewer.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/setup"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#B5122B] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E11D3F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D3F]"
                >
                  <span>Start Practicing</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center rounded-xl border border-[#34252B] bg-[#181316] px-6 py-3 text-sm font-medium text-white transition-colors hover:border-[#B5122B] hover:bg-[#21191E]"
                >
                  Explore How It Works
                </a>
              </div>
            </div>

            {/* Right Interactive Voice-Interview Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#34252B] bg-[#181316]/95 p-6 shadow-2xl">
                <div className="flex items-center justify-between text-xs text-[#B8AEB2] mb-5">
                  <span>Voice Preview · {activeSample.mode} Mode</span>
                  <div className="flex items-center gap-1.5">
                    {SAMPLE_PROMPTS.map((item, idx) => (
                      <button
                        key={item.mode}
                        type="button"
                        onClick={() => setSampleIndex(idx)}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                          sampleIndex === idx
                            ? "bg-[#650D20] text-white border border-[#B5122B]"
                            : "bg-[#110D10] text-[#797177] hover:text-white border border-[#34252B]"
                        }`}
                      >
                        {item.mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[#34252B]/80 bg-[#110D10] py-7 px-4">
                  <SoundwaveVisualizer active={previewPlaying} compact />
                </div>

                <div className="mt-5 flex items-center justify-between gap-4 border-b border-[#34252B]/70 pb-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setPreviewPlaying((p) => !p)}
                      aria-label={previewPlaying ? "Pause sample wave" : "Play sample wave"}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#B5122B] text-white transition-colors hover:bg-[#E11D3F]"
                    >
                      {previewPlaying ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4 ml-0.5" />
                      )}
                    </button>
                    <div>
                      <p className="text-xs text-[#797177]">Sample duration</p>
                      <p className="font-mono text-sm font-medium text-white tabular-nums">
                        {formatTimer(previewSeconds)}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-[#797177]">Status</p>
                    <p className="text-xs font-medium text-emerald-400">
                      {previewPlaying ? activeSample.status : "Paused"}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-xs text-[#797177] mb-1.5">Sample interview question</p>
                  <p className="text-sm font-medium leading-relaxed text-white">
                    &ldquo;{activeSample.question}&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            How It Works
          </h2>
          <p className="mt-2.5 text-sm text-[#B8AEB2] sm:text-base">
            From custom role configuration to structured coaching hints in four focused steps.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: "1",
              title: "Set Up Your Interview",
              desc: "Choose your target role, pressure mode, question categories, and explicit call consents.",
              icon: SlidersHorizontal,
            },
            {
              step: "2",
              title: "Take the AI Call",
              desc: "Answer one spoken question at a time via Bolna AI telephony or interactive browser voice.",
              icon: PhoneCall,
            },
            {
              step: "3",
              title: "Get Personalised Feedback",
              desc: "Receive clear scoring, one specific strength, and tailored coaching hints per response.",
              icon: MessageSquareText,
            },
            {
              step: "4",
              title: "Track Your Progress",
              desc: "Measure score trends across categories and pressure modes over time.",
              icon: TrendingUp,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-[#34252B] bg-[#181316] p-6 transition-colors hover:border-[#650D20]"
              >
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#B5122B]/50 bg-[#650D20]/30 text-[#E11D3F]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-semibold text-white">
                  {item.step}. {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#B8AEB2]">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interview Pressure Modes */}
      <section className="border-y border-[#34252B]/60 bg-[#110D10]/70">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Interview Pressure Modes
            </h2>
            <p className="mt-2.5 text-sm text-[#B8AEB2] sm:text-base">
              Train for calm screening conversations or demanding follow-up rounds. Select a mode to configure your session.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                mode: "Friendly" as PressureMode,
                desc: "A supportive and conversational interviewer.",
                detail: "Ideal for warming up structure, building fluency, and articulating career stories clearly.",
                icon: HeartHandshake,
              },
              {
                mode: "Strict" as PressureMode,
                desc: "A direct interviewer who challenges unclear answers.",
                detail: "Tests precision, evidence, and composure when vague claims are questioned directly.",
                icon: ShieldAlert,
              },
              {
                mode: "Rushed" as PressureMode,
                desc: "A faster-paced interviewer that tests quick thinking.",
                detail: "Simulates tight executive screens where concise answers in under 60 seconds matter.",
                icon: Zap,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.mode}
                  type="button"
                  onClick={() => handleSelectPressure(item.mode)}
                  className="group text-left rounded-2xl border border-[#34252B] bg-[#181316] p-6 transition-all hover:border-[#B5122B] hover:bg-[#21191E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D3F]"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#34252B] bg-[#110D10] text-[#E11D3F] group-hover:border-[#B5122B]/60">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-medium text-[#797177] group-hover:text-[#E11D3F] transition-colors">
                      Practice Mode →
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    {item.mode} —
                  </h3>
                  <p className="mt-1.5 text-sm font-medium text-white/90">
                    {item.desc}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#B8AEB2]">
                    {item.detail}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Features Built for Real Rehearsal
          </h2>
          <p className="mt-2.5 text-sm text-[#B8AEB2] sm:text-base">
            Every workflow is designed around spoken clarity, targeted coaching, and user privacy.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "AI-Powered Interviews",
              desc: "Dynamic single-question interviewing adapted to your background, industry, and desired role.",
              icon: Cpu,
            },
            {
              title: "Personalised Feedback",
              desc: "Evaluates relevance, clarity, structure, and real examples with Try This and Consider Adding hints.",
              icon: Sparkles,
            },
            {
              title: "Multiple Pressure Modes",
              desc: "Switch between Friendly, Strict, and Rushed interview styles depending on your prep stage.",
              icon: Target,
            },
            {
              title: "Track Your Progress",
              desc: "Visualise scores over time, category breakdowns, and recurring strengths from real reviews.",
              icon: BarChart3,
            },
            {
              title: "Flexible Callbacks",
              desc: "Choose immediate web voice practice or configure Bolna AI outbound call preferences on your terms.",
              icon: Clock,
            },
            {
              title: "Privacy First",
              desc: "Explicit opt-in required for calls and transcript storage. Zero automatic callbacks; delete data anytime.",
              icon: ShieldCheck,
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-[#34252B] bg-[#181316] p-6"
              >
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#34252B] bg-[#110D10] text-[#E11D3F]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-semibold text-white">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#B8AEB2]">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Why VANTA & Final CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="mb-10 max-w-3xl">
          <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
            Why VANTA
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#B8AEB2] sm:text-base">
            Practising silently in your head feels comfortable until a real interviewer asks a sharp follow-up out loud. VANTA by Hard Talk Gym gives you a high-precision voice arena to test your phrasing under pressure before the real conversation happens.
          </p>
        </div>

        <div className="rounded-2xl border border-[#B5122B]/50 vanta-cta-glow px-6 py-12 text-center sm:px-12">
          <p className="text-xs font-medium tracking-[0.16em] text-[#B8AEB2] mb-3">
            FIND YOUR VOICE. OWN THE INTERVIEW.
          </p>
          <h2
            className="font-display text-2xl font-bold text-white sm:text-4xl max-w-2xl mx-auto"
            style={{ textWrap: "balance" }}
          >
            Your next opportunity deserves your best answer.
          </h2>
          <div className="mt-7 flex justify-center">
            <Link
              to="/setup"
              className="inline-flex items-center gap-2 rounded-xl bg-[#B5122B] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#E11D3F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D3F]"
            >
              <span>Start Your Practice</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
