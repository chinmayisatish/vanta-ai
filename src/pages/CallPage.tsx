import React, { useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Mic,
  Square,
  Volume2,
  VolumeX,
  Send,
  AlertCircle,
  CheckCircle2,
  PhoneOff,
  RotateCcw,
  ArrowRight,
  Sparkles,
  Loader2,
  PhoneCall,
} from "lucide-react";
import { SoundwaveVisualizer } from "../components/SoundwaveVisualizer";
import { FALLBACK_QUESTION_BANK } from "../data/demoData";
import {
  CallUIState,
  IntegrationStatus,
  InterviewConfig,
  InterviewLanguage,
  InterviewMode,
  InterviewReview,
  InterviewTurn,
  QuestionCategory,
} from "../types/vanta";
import {
  loadInterviewConfig,
  loadUserProfile,
  persistReview,
  saveInterviewConfig,
} from "../utils/storage";

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const CallPage: React.FC = () => {
  const navigate = useNavigate();
  const [config, setConfig] = useState<InterviewConfig>(() => loadInterviewConfig());
  const profile = loadUserProfile();

  const [mode, setMode] = useState<InterviewMode>(() =>
    config.callbackPreference === "Web Voice Only" ? "demo" : "live"
  );
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [callState, setCallState] = useState<CallUIState>("Idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Active interview state
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [currentTurnIndex, setCurrentTurnIndex] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState<string>("");
  const [currentCategory, setCurrentCategory] = useState<string>("Introduction");
  const [currentAck, setCurrentAck] = useState<string>("");
  const [loadingQuestion, setLoadingQuestion] = useState(false);

  // Voice recording & dictation state
  const [draftAnswer, setDraftAnswer] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(profile.voiceAudioEnabled);

  // Timer & progress
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [bolnaExecutionId, setBolnaExecutionId] = useState<string | null>(null);
  const [bolnaStatusRaw, setBolnaStatusRaw] = useState<string | null>(null);
  const [bolnaTranscript, setBolnaTranscript] = useState<string | null>(null);
  const [bolnaFinalizing, setBolnaFinalizing] = useState(false);
  const [fetchingTranscript, setFetchingTranscript] = useState(false);

  // Evaluation state
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [savedReviewId, setSavedReviewId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const analyserIntervalRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const bolnaPollRef = useRef<number | null>(null);
  const pollingInFlightRef = useRef(false);
  const elapsedSecondsRef = useRef(0);
  const configRef = useRef(config);
  configRef.current = config;

  const roleLabel =
    config.role === "Other / Custom" && config.customRole
      ? config.customRole
      : config.desiredJobRole || config.role || "Candidate";

  const totalQuestions = config.focusQuestion ? 1 : config.questionCount || 5;

  // Fetch server integration readiness on mount
  useEffect(() => {
    setConfig(loadInterviewConfig());
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (d?.integrations) setIntegrations(d.integrations);
      })
      .catch(() => {});
  }, []);

  // Call timer while Connecting / Calling / In Conversation
  useEffect(() => {
    if (
      callState === "Connecting" ||
      callState === "Calling" ||
      callState === "In Conversation"
    ) {
      const id = window.setInterval(() => {
        setElapsedSeconds((s) => {
          const next = s + 1;
          elapsedSecondsRef.current = next;
          return next;
        });
      }, 1000);
      return () => window.clearInterval(id);
    }
  }, [callState]);

  // Cleanup audio streams, speech synthesis, and polls on unmount
  useEffect(() => {
    return () => {
      stopVoiceCapture();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (bolnaPollRef.current) {
        window.clearInterval(bolnaPollRef.current);
      }
    };
  }, []);

  const getSpeechLangCode = (lang?: InterviewLanguage) => {
    if (lang === "Hindi") return "hi-IN";
    if (lang === "Hinglish (English + Hindi)") return "en-IN";
    return "en-US";
  };

  const updateConfigField = <K extends keyof InterviewConfig>(
    key: K,
    value: InterviewConfig[K]
  ) => {
    setConfig((prev) => {
      const next = { ...prev, [key]: value };
      saveInterviewConfig(next);
      return next;
    });
  };

  const speakText = (text: string) => {
    if (!ttsEnabled || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = getSpeechLangCode(config.preferredLanguage);
    utterance.rate = config.pressureMode === "Rushed" ? 1.15 : 0.98;
    utterance.pitch = config.pressureMode === "Strict" ? 0.92 : 1.0;
    utterance.onstart = () => setAiSpeaking(true);
    utterance.onend = () => setAiSpeaking(false);
    utterance.onerror = () => setAiSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const formatTimer = (sec: number) => {
    const hrs = Math.floor(sec / 3600)
      .toString()
      .padStart(2, "0");
    const mins = Math.floor((sec % 3600) / 60)
      .toString()
      .padStart(2, "0");
    const secs = (sec % 60).toString().padStart(2, "0");
    return `${hrs}:${mins}:${secs}`;
  };

  const pickFallbackQuestion = (qIndex: number): { question: string; category: string } => {
    if (config.focusQuestion && qIndex === 0) {
      return {
        question: config.focusQuestion.question,
        category: config.focusQuestion.category,
      };
    }
    const cats =
      config.questionCategories.length > 0
        ? config.questionCategories
        : (["Introduction", "Technical", "Behavioural"] as QuestionCategory[]);
    const cat = cats[qIndex % cats.length];
    const pool = FALLBACK_QUESTION_BANK[cat] || FALLBACK_QUESTION_BANK.Introduction;
    const question = pool[Math.floor(qIndex / cats.length) % pool.length];
    return { question, category: cat };
  };

  const fetchNextQuestion = async (
    nextIdx: number,
    completedTurns: InterviewTurn[]
  ) => {
    if (config.focusQuestion && nextIdx === 0) {
      setCurrentAck("Focusing on your selected practice question.");
      setCurrentQuestion(config.focusQuestion.question);
      setCurrentCategory(config.focusQuestion.category);
      speakText(config.focusQuestion.question);
      return;
    }

    setLoadingQuestion(true);
    try {
      const res = await fetch("/api/interview/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          questionIndex: nextIdx,
          previousTurns: completedTurns,
        }),
      });
      const data = await res.json();
      if (res.ok && data.question) {
        setCurrentAck(data.acknowledgment || "");
        setCurrentQuestion(data.question);
        setCurrentCategory(data.category || "General");
        speakText(
          data.acknowledgment
            ? `${data.acknowledgment} ${data.question}`
            : data.question
        );
      } else {
        const fb = pickFallbackQuestion(nextIdx);
        setCurrentAck(
          nextIdx === 0
            ? `Welcome. Let's begin your ${config.pressureMode.toLowerCase()} practice round.`
            : "Thank you. Let's move to the next question."
        );
        setCurrentQuestion(fb.question);
        setCurrentCategory(fb.category);
        speakText(fb.question);
      }
    } catch {
      const fb = pickFallbackQuestion(nextIdx);
      setCurrentAck("");
      setCurrentQuestion(fb.question);
      setCurrentCategory(fb.category);
      speakText(fb.question);
    } finally {
      setLoadingQuestion(false);
    }
  };

  const pollBolnaExecutionOnce = async (
    execId: string
  ): Promise<{
    isTerminal: boolean;
    uiState?: CallUIState;
    transcript?: string | null;
    duration?: number;
  }> => {
    const pollRes = await fetch(
      `/api/bolna/executions/${encodeURIComponent(execId)}`
    );
    const pollData = await pollRes.json();
    if (!pollRes.ok) {
      throw new Error(
        pollData?.error || "Unable to fetch latest Bolna call status."
      );
    }

    setBolnaStatusRaw(pollData.status || null);
    setCallState(pollData.uiState || "Connecting");
    setBolnaFinalizing(Boolean(pollData.finalizing));

    const duration =
      typeof pollData.conversation_duration === "number" &&
      pollData.conversation_duration > 0
        ? Math.round(pollData.conversation_duration)
        : elapsedSecondsRef.current;
    if (
      typeof pollData.conversation_duration === "number" &&
      pollData.conversation_duration > 0
    ) {
      const rounded = Math.round(pollData.conversation_duration);
      elapsedSecondsRef.current = rounded;
      setElapsedSeconds(rounded);
    }

    if (pollData.isTerminal) {
      if (bolnaPollRef.current) {
        window.clearInterval(bolnaPollRef.current);
        bolnaPollRef.current = null;
      }
      setBolnaFinalizing(false);

      if (pollData.uiState === "Failed") {
        setErrorMsg(
          pollData.error_message ||
            `Call ended with status: ${pollData.status}. No automatic retry will occur.`
        );
      } else if (pollData.uiState === "Completed") {
        if (pollData.transcript) {
          setFetchingTranscript(false);
          setBolnaTranscript(pollData.transcript);
          await finalizeAndEvaluateLiveTranscript(
            pollData.transcript,
            execId,
            duration
          );
        } else {
          setFetchingTranscript(true);
          let resolvedTranscript: string | null = null;
          let resolvedDuration = duration;
          for (let attempt = 0; attempt < 3; attempt++) {
            await new Promise((r) => setTimeout(r, 1500));
            try {
              const retryRes = await fetch(
                `/api/bolna/executions/${encodeURIComponent(execId)}`
              );
              const retryData = await retryRes.json();
              if (retryRes.ok && retryData.transcript) {
                resolvedTranscript = retryData.transcript;
                if (
                  typeof retryData.conversation_duration === "number" &&
                  retryData.conversation_duration > 0
                ) {
                  resolvedDuration = Math.round(retryData.conversation_duration);
                  setElapsedSeconds(resolvedDuration);
                }
                break;
              }
            } catch {
              // continue retry loop
            }
          }
          setFetchingTranscript(false);
          if (resolvedTranscript) {
            setBolnaTranscript(resolvedTranscript);
            await finalizeAndEvaluateLiveTranscript(
              resolvedTranscript,
              execId,
              resolvedDuration
            );
          } else {
            setEvalError(
              "Call completed on Bolna, but the call transcript has not finished processing yet. Click Refresh Call Status & Transcript below to retrieve it."
            );
          }
        }
      }
    }

    return {
      isTerminal: Boolean(pollData.isTerminal),
      uiState: pollData.uiState,
      transcript: pollData.transcript ?? null,
      duration,
    };
  };

  const handleManualBolnaRefresh = async () => {
    if (!bolnaExecutionId) return;
    setErrorMsg(null);
    setEvalError(null);
    setFetchingTranscript(true);
    try {
      const result = await pollBolnaExecutionOnce(bolnaExecutionId);
      if (!result.isTerminal) {
        setErrorMsg(
          `Call is currently "${bolnaStatusRaw || result.uiState || "in-progress"}". Wait for the phone call to finish, then click Refresh Call Status & Transcript again.`
        );
      }
    } catch (err) {
      setEvalError(
        err instanceof Error
          ? err.message
          : "Unable to refresh Bolna execution status."
      );
    } finally {
      setFetchingTranscript(false);
    }
  };

  // Explicit user-triggered Start Interview
  const handleStartCall = async () => {
    setErrorMsg(null);
    setEvalError(null);
    setSavedReviewId(null);
    setTurns([]);
    setCurrentTurnIndex(0);
    setElapsedSeconds(0);
    setDraftAnswer("");
    setBolnaTranscript(null);
    setBolnaStatusRaw(null);
    setBolnaFinalizing(false);
    setFetchingTranscript(false);

    if (!config.callConsent) {
      setErrorMsg(
        "Explicit AI-call consent is required before starting. Confirm consent below or in Interview Setup."
      );
      return;
    }

    if (mode === "live") {
      const digitsOnly = config.phoneNumber.replace(/\D/g, "");
      if (!digitsOnly || digitsOnly.length < 7 || digitsOnly.length > 14) {
        setErrorMsg(
          "Please enter a valid recipient phone number (7–14 digits) before starting your Live Bolna AI interview call."
        );
        return;
      }

      // Real Bolna AI Outbound Call Flow
      setCallState("Preparing");
      try {
        const res = await fetch("/api/bolna/call", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ config }),
        });
        const data = await res.json();
        if (!res.ok) {
          setCallState("Failed");
          const detailSuffix =
            data?.bolnaError?.detail &&
            typeof data.bolnaError.detail === "string" &&
            !String(data.error || "").includes(data.bolnaError.detail)
              ? ` (${data.bolnaError.detail})`
              : "";
          setErrorMsg(
            (data.error ||
              "Unable to initiate Bolna AI outbound call. Check your server configuration or switch to Demo Mode.") +
              detailSuffix
          );
          return;
        }
        setBolnaExecutionId(data.execution_id);
        setBolnaStatusRaw(data.status || "queued");
        setCallState(data.uiState || "Connecting");

        if (bolnaPollRef.current) {
          window.clearInterval(bolnaPollRef.current);
        }

        setElapsedSeconds(0);
        elapsedSecondsRef.current = 0;

        // Poll GET /api/bolna/executions/:executionId until terminal state
        bolnaPollRef.current = window.setInterval(async () => {
          if (pollingInFlightRef.current) return;
          pollingInFlightRef.current = true;
          try {
            await pollBolnaExecutionOnce(data.execution_id);
          } catch {
            // keep polling on transient glitch
          } finally {
            pollingInFlightRef.current = false;
          }
        }, 3000);
      } catch (err) {
        setCallState("Failed");
        setErrorMsg(
          err instanceof Error ? err.message : "Network error initiating Bolna call."
        );
      }
      return;
    }

    // Demo / Interactive Browser Voice Mode
    setCallState("Preparing");
    await new Promise((r) => setTimeout(r, 450));
    setCallState("Connecting");
    await new Promise((r) => setTimeout(r, 500));
    setCallState("In Conversation");
    await fetchNextQuestion(0, []);
  };

  // Voice Input Capture (Web Speech API + MediaRecorder + Web Audio Analyser)
  const startVoiceCapture = async () => {
    setErrorMsg(null);
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setAiSpeaking(false);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Audio level meter for SoundwaveVisualizer
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      analyserIntervalRef.current = window.setInterval(() => {
        analyser.getByteFrequencyData(dataArray);
        const avg =
          dataArray.reduce((sum, val) => sum + val, 0) / dataArray.length;
        setAudioLevel(Math.min(1, avg / 90));
      }, 80);

      // MediaRecorder backup for server-side Gemini audio transcription
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);

      // Live Web Speech API dictation if supported
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = getSpeechLangCode(config.preferredLanguage);
        const baseText = draftAnswer.trim() ? `${draftAnswer.trim()} ` : "";
        rec.onresult = (event) => {
          let combined = "";
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript;
          }
          setDraftAnswer(`${baseText}${combined}`.trim());
        };
        rec.onerror = () => {
          // Audio recorder fallback handles transcription when stop is pressed
        };
        rec.start();
        recognitionRef.current = rec;
      }
    } catch {
      setErrorMsg(
        "Microphone access was denied or unavailable. You can still type your spoken answer directly below."
      );
    }
  };

  const stopVoiceCapture = () => {
    setIsRecording(false);
    setAudioLevel(0);

    if (analyserIntervalRef.current) {
      window.clearInterval(analyserIntervalRef.current);
      analyserIntervalRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      const hadLiveTranscript = draftAnswer.trim().length > 0;
      recorder.onstop = async () => {
        if (!hadLiveTranscript && audioChunksRef.current.length > 0) {
          setIsTranscribing(true);
          try {
            const blob = new Blob(audioChunksRef.current, {
              type: recorder.mimeType || "audio/webm",
            });
            const reader = new FileReader();
            reader.onloadend = async () => {
              const resultStr = String(reader.result || "");
              const base64 = resultStr.split(",")[1];
              if (base64) {
                const res = await fetch("/api/interview/transcribe", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    audioBase64: base64,
                    mimeType: blob.type || "audio/webm",
                  }),
                });
                const data = await res.json();
                if (res.ok && data.transcript) {
                  setDraftAnswer((prev) =>
                    prev.trim()
                      ? `${prev.trim()} ${data.transcript}`
                      : data.transcript
                  );
                }
              }
              setIsTranscribing(false);
            };
            reader.readAsDataURL(blob);
          } catch {
            setIsTranscribing(false);
          }
        }
      };
      recorder.stop();
      mediaRecorderRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const handleSubmitAnswer = async () => {
    if (isRecording) stopVoiceCapture();
    const cleaned = draftAnswer.trim();
    if (!cleaned) {
      setErrorMsg("Record or type your answer before submitting, or skip to end.");
      return;
    }
    setErrorMsg(null);

    const newTurn: InterviewTurn = {
      id: `turn-${Date.now()}-${currentTurnIndex + 1}`,
      questionNumber: currentTurnIndex + 1,
      category: currentCategory,
      acknowledgment: currentAck,
      question: currentQuestion,
      answer: cleaned,
    };

    const updatedTurns = [...turns, newTurn];
    setTurns(updatedTurns);
    setDraftAnswer("");

    const nextIdx = currentTurnIndex + 1;
    if (nextIdx >= totalQuestions) {
      await finishDemoInterview(updatedTurns);
    } else {
      setCurrentTurnIndex(nextIdx);
      await fetchNextQuestion(nextIdx, updatedTurns);
    }
  };

  const handleStopOrEndInterview = async (stoppedEarly: boolean) => {
    stopVoiceCapture();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setAiSpeaking(false);
    }
    if (bolnaPollRef.current) {
      window.clearInterval(bolnaPollRef.current);
      bolnaPollRef.current = null;
    }

    if (mode === "live") {
      setBolnaFinalizing(false);
      if (stoppedEarly) {
        setCallState("Failed");
        setErrorMsg(
          "Live status polling paused. If your Bolna phone call had already connected, click Refresh Call Status & Transcript to retrieve the real transcript and feedback."
        );
        return;
      }

      if (bolnaExecutionId) {
        setFetchingTranscript(true);
        try {
          const result = await pollBolnaExecutionOnce(bolnaExecutionId);
          if (!result.isTerminal) {
            await new Promise((r) => setTimeout(r, 1500));
            const secondCheck = await pollBolnaExecutionOnce(bolnaExecutionId);
            if (!secondCheck.isTerminal) {
              setCallState("Completed");
              setEvalError(
                "Waiting for Bolna to finish finalizing the call transcript. Click Refresh Call Status & Transcript below to pull the completed call transcript."
              );
            }
          }
        } catch (err) {
          setCallState("Completed");
          setEvalError(
            err instanceof Error
              ? err.message
              : "Could not retrieve Bolna transcript yet. Click Refresh Call Status & Transcript to try again."
          );
        } finally {
          setFetchingTranscript(false);
        }
      } else {
        setCallState("Completed");
      }
      return;
    }

    // If user typed a partial answer before pressing End Interview, include it
    let finalTurns = [...turns];
    if (draftAnswer.trim() && currentQuestion) {
      finalTurns.push({
        id: `turn-${Date.now()}-final`,
        questionNumber: currentTurnIndex + 1,
        category: currentCategory,
        question: currentQuestion,
        answer: draftAnswer.trim(),
      });
      setTurns(finalTurns);
      setDraftAnswer("");
    }

    if (finalTurns.length === 0) {
      setCallState("Completed");
      setEvalError(
        "Interview ended before any answers were submitted, so no evaluation was generated."
      );
      return;
    }

    await finishDemoInterview(finalTurns);
  };

  const finishDemoInterview = async (finalTurns: InterviewTurn[]) => {
    setCallState("Completed");
    setEvaluating(true);
    setEvalError(null);

    try {
      const res = await fetch("/api/interview/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          turns: finalTurns,
          transcriptConsented: config.transcriptConsent,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.evaluation) {
        setEvalError(
          data.error ||
            "AI evaluation could not be completed. You can retry evaluation below."
        );
        setEvaluating(false);
        return;
      }

      const evalResult = data.evaluation;
      const evaluatedTurns: InterviewTurn[] = finalTurns.map((turn) => {
        const matched = evalResult.evaluations?.find(
          (e: { turnId: string }) => e.turnId === turn.id
        );
        return {
          ...turn,
          // Strictly respect transcript storage consent
          answer: config.transcriptConsent
            ? turn.answer
            : "[Transcript not stored per user privacy preference]",
          evaluation: matched,
        };
      });

      const fullTranscript = config.transcriptConsent
        ? finalTurns
            .map(
              (t, idx) =>
                `Q${idx + 1} (${t.category}): ${t.question}\nCandidate: ${t.answer}`
            )
            .join("\n\n")
        : undefined;

      const reviewId = `review-${Date.now()}`;
      const newReview: InterviewReview = {
        id: reviewId,
        createdAt: new Date().toISOString(),
        role: roleLabel,
        industryTrack: config.role,
        pressureMode: config.pressureMode,
        interviewType: config.interviewType,
        mode: "demo",
        isDemoData: false,
        transcriptConsented: config.transcriptConsent,
        fullTranscript,
        questionsAnswered: finalTurns.filter((t) => t.answer.trim().length > 0).length,
        totalQuestions,
        overallScore:
          typeof evalResult.overallScore === "number"
            ? evalResult.overallScore
            : null,
        overallSummary: evalResult.overallSummary || "",
        recurringStrengths: Array.isArray(evalResult.recurringStrengths)
          ? evalResult.recurringStrengths
          : [],
        areasToImprove: Array.isArray(evalResult.areasToImprove)
          ? evalResult.areasToImprove
          : [],
        turns: evaluatedTurns,
        preferredLanguage: config.preferredLanguage || "English",
        durationSeconds: elapsedSeconds,
      };

      await persistReview(newReview);
      setSavedReviewId(reviewId);
    } catch (err) {
      setEvalError(
        err instanceof Error
          ? err.message
          : "Network error while evaluating interview responses."
      );
    } finally {
      setEvaluating(false);
    }
  };

  const finalizeAndEvaluateLiveTranscript = async (
    transcriptText: string,
    execId: string,
    durationSec: number
  ) => {
    const activeConfig = configRef.current;
    const activeRoleLabel =
      activeConfig.role === "Other / Custom" && activeConfig.customRole
        ? activeConfig.customRole
        : activeConfig.desiredJobRole || activeConfig.role || "Candidate";

    setEvaluating(true);
    setEvalError(null);

    try {
      const res = await fetch("/api/interview/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: activeConfig,
          rawTranscript: transcriptText,
          transcriptConsented: activeConfig.transcriptConsent,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.evaluation) {
        setEvalError(data.error || "Failed to evaluate Bolna call transcript.");
        setEvaluating(false);
        return;
      }

      const evalResult = data.evaluation;
      const rawTurns: InterviewTurn[] =
        Array.isArray(data.parsedTurns) && data.parsedTurns.length > 0
          ? data.parsedTurns
          : [
              {
                id: `bolna-${execId}`,
                questionNumber: 1,
                category: activeConfig.questionCategories[0] || "General",
                question: `Bolna AI Voice Interview (${activeRoleLabel} · ${activeConfig.pressureMode} Mode)`,
                answer: transcriptText,
              },
            ];

      const evaluatedTurns: InterviewTurn[] = rawTurns.map((turn, idx) => {
        const matched =
          evalResult.evaluations?.find(
            (e: { turnId: string }) => e.turnId === turn.id
          ) || evalResult.evaluations?.[idx];
        return {
          ...turn,
          answer: activeConfig.transcriptConsent
            ? turn.answer
            : "[Transcript not stored per user privacy preference]",
          evaluation: matched,
        };
      });

      const answeredCount = rawTurns.filter(
        (t) =>
          t.answer &&
          t.answer.trim().length > 0 &&
          t.answer.trim() !== "[NO RESPONSE PROVIDED]"
      ).length;

      const reviewId = `review-live-${Date.now()}`;
      const newReview: InterviewReview = {
        id: reviewId,
        createdAt: new Date().toISOString(),
        role: activeRoleLabel,
        industryTrack: activeConfig.role,
        pressureMode: activeConfig.pressureMode,
        interviewType: activeConfig.interviewType,
        mode: "live",
        isDemoData: false,
        transcriptConsented: activeConfig.transcriptConsent,
        fullTranscript: activeConfig.transcriptConsent ? transcriptText : undefined,
        questionsAnswered: answeredCount,
        totalQuestions: Math.max(evaluatedTurns.length, activeConfig.questionCount || evaluatedTurns.length),
        overallScore:
          typeof evalResult.overallScore === "number"
            ? evalResult.overallScore
            : null,
        overallSummary: evalResult.overallSummary || "",
        recurringStrengths: Array.isArray(evalResult.recurringStrengths)
          ? evalResult.recurringStrengths
          : [],
        areasToImprove: Array.isArray(evalResult.areasToImprove)
          ? evalResult.areasToImprove
          : [],
        turns: evaluatedTurns,
        bolnaExecutionId: execId,
        preferredLanguage: activeConfig.preferredLanguage || "English",
        durationSeconds: durationSec,
      };
      await persistReview(newReview);
      setSavedReviewId(reviewId);
    } catch {
      setEvalError("Network error evaluating Bolna call transcript.");
    } finally {
      setEvaluating(false);
    }
  };

  const progressPercent =
    callState === "Completed"
      ? 100
      : callState === "Idle"
      ? 0
      : mode === "live"
      ? bolnaFinalizing
        ? 90
        : callState === "In Conversation"
        ? 65
        : callState === "Calling"
        ? 35
        : 15
      : Math.min(
          95,
          Math.round(((turns.length + (currentQuestion ? 0.4 : 0)) / totalQuestions) * 100)
        );

  const isActiveCall =
    callState === "Preparing" ||
    callState === "Connecting" ||
    callState === "Calling" ||
    callState === "In Conversation";

  const statusHeadline =
    callState === "Idle"
      ? "Ready when you are"
      : callState === "Preparing"
      ? "Preparing your interview session..."
      : callState === "Connecting"
      ? "Connecting to AI interviewer..."
      : callState === "Calling"
      ? `Calling ${config.countryCode} ${config.phoneNumber}...`
      : callState === "In Conversation"
      ? mode === "live"
        ? bolnaFinalizing
          ? "Call ended — retrieving transcript & feedback..."
          : "Bolna AI Interviewer is live on call"
        : isRecording
        ? "AI Interviewer is listening"
        : aiSpeaking
        ? "AI Interviewer is speaking"
        : "Your turn to respond"
      : callState === "Completed"
      ? fetchingTranscript
        ? "Retrieving call transcript from Bolna..."
        : "Interview completed"
      : "Call did not complete";

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#09090B] py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-6xl">
        {/* Top Heading */}
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Your interview starts now.
          </h1>
          <p className="mt-2 text-sm text-[#B8AEB2] sm:text-base">
            Stay focused. Speak naturally. Give every answer your best.
          </p>

          {/* Explicit Mode Switcher (Demo Mode vs Live Bolna Mode) */}
          <div className="mt-5 inline-flex items-center rounded-xl border border-[#34252B] bg-[#110D10] p-1">
            <button
              type="button"
              disabled={isActiveCall}
              onClick={() => {
                setMode("demo");
                setErrorMsg(null);
              }}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                mode === "demo"
                  ? "bg-[#B5122B] text-white"
                  : "text-[#B8AEB2] hover:text-white"
              }`}
            >
              DEMO MODE · Browser Voice
            </button>
            <button
              type="button"
              disabled={isActiveCall}
              onClick={() => {
                setMode("live");
                setErrorMsg(null);
              }}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                mode === "live"
                  ? "bg-[#B5122B] text-white"
                  : "text-[#B8AEB2] hover:text-white"
              }`}
            >
              LIVE MODE · Bolna AI Call
            </button>
          </div>
        </div>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Stage Card */}
          <div className="lg:col-span-7 rounded-2xl border border-[#34252B] bg-[#181316] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4 mb-6">
                <span className="text-xs font-semibold tracking-wider text-[#E11D3F]">
                  {mode === "demo" ? "DEMO MODE" : "LIVE BOLNA AI"}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Preferred interview language"
                    disabled={isActiveCall}
                    value={config.preferredLanguage || "English"}
                    onChange={(e) =>
                      updateConfigField(
                        "preferredLanguage",
                        e.target.value as InterviewLanguage
                      )
                    }
                    className="rounded-lg border border-[#34252B] bg-[#110D10] px-2.5 py-1.5 text-xs text-white focus:border-[#B5122B] focus:outline-none disabled:opacity-50"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Hinglish (English + Hindi)">Hinglish (EN + HI)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !ttsEnabled;
                      setTtsEnabled(next);
                      if (!next && "speechSynthesis" in window) {
                        window.speechSynthesis.cancel();
                        setAiSpeaking(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#34252B] bg-[#110D10] px-3 py-1.5 text-xs text-[#B8AEB2] hover:text-white"
                  >
                    {ttsEnabled ? (
                      <>
                        <Volume2 className="h-3.5 w-3.5 text-[#E11D3F]" />
                        <span>Voice On</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="h-3.5 w-3.5" />
                        <span>Voice Muted</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <h2 className="text-center font-display text-lg font-semibold text-white sm:text-xl">
                {statusHeadline}
              </h2>

              {/* Soundwave Centerpiece */}
              <div className="my-8 py-4">
                <SoundwaveVisualizer
                  active={isRecording || isActiveCall}
                  speaking={aiSpeaking}
                  audioLevel={audioLevel}
                  muted={!isRecording && callState === "In Conversation" && mode === "demo"}
                />
              </div>

              {/* Timer & Connection */}
              <div className="text-center space-y-2">
                <p className="font-mono text-3xl font-bold tracking-tight text-white tabular-nums sm:text-4xl">
                  {formatTimer(elapsedSeconds)}
                </p>

                <div className="inline-flex items-center gap-2 text-xs font-medium">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      callState === "In Conversation"
                        ? "bg-emerald-400"
                        : callState === "Failed"
                        ? "bg-[#E11D3F]"
                        : isActiveCall
                        ? "bg-amber-400"
                        : "bg-[#797177]"
                    }`}
                  />
                  <span
                    className={
                      callState === "In Conversation"
                        ? "text-emerald-400"
                        : callState === "Failed"
                        ? "text-[#E11D3F]"
                        : "text-[#B8AEB2]"
                    }
                  >
                    Connection: {callState}
                    {bolnaStatusRaw && mode === "live" ? ` (${bolnaStatusRaw})` : ""}
                  </span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mt-7">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#B8AEB2]">Call progress</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#110D10] border border-[#34252B]">
                  <div
                    style={{ width: `${progressPercent}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-[#B5122B] to-[#E11D3F] transition-all duration-300"
                  />
                </div>
              </div>
            </div>

            {/* Interactive Voice Input Area during Demo Conversation */}
            {mode === "demo" && callState === "In Conversation" && (
              <div className="mt-7 space-y-3 rounded-xl border border-[#34252B] bg-[#110D10] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#B8AEB2]">
                    Speak your answer or refine transcript before submitting
                  </span>
                  <button
                    type="button"
                    onClick={isRecording ? stopVoiceCapture : startVoiceCapture}
                    disabled={isTranscribing}
                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                      isRecording
                        ? "bg-[#E11D3F] text-white"
                        : "border border-[#B5122B] bg-[#650D20]/40 text-white hover:bg-[#B5122B]"
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <Square className="h-3.5 w-3.5" />
                        <span>Stop Mic</span>
                      </>
                    ) : isTranscribing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Transcribing...</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5" />
                        <span>Speak Answer</span>
                      </>
                    )}
                  </button>
                </div>

                <textarea
                  rows={3}
                  value={draftAnswer}
                  onChange={(e) => setDraftAnswer(e.target.value)}
                  placeholder="Click 'Speak Answer' to dictate with your microphone, or type your response here..."
                  className="w-full rounded-lg border border-[#34252B] bg-[#181316] px-3.5 py-2.5 text-sm text-white placeholder-[#797177] focus:border-[#B5122B] focus:outline-none"
                />

                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] text-[#797177]">
                    Web Speech &amp; Gemini Audio Dictation Active · External voice typing supported
                  </span>
                  <button
                    type="button"
                    onClick={handleSubmitAnswer}
                    disabled={loadingQuestion || isTranscribing}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#B5122B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D3F] disabled:opacity-50"
                  >
                    <span>
                      {currentTurnIndex + 1 >= totalQuestions
                        ? "Submit Final Answer"
                        : "Submit & Next Question"}
                    </span>
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Error Banner */}
            {errorMsg && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#E11D3F]/60 bg-[#650D20]/30 p-3.5 text-xs text-white">
                <AlertCircle className="h-4 w-4 text-[#E11D3F] shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <p className="leading-relaxed">{errorMsg}</p>
                  {mode === "live" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("demo");
                        setCallState("Idle");
                        setErrorMsg(null);
                      }}
                      className="rounded-lg bg-[#B5122B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E11D3F]"
                    >
                      Switch to Demo Browser Voice Mode
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Live Mode Pre-Call Details (Phone + Consent check) */}
            {mode === "live" && (callState === "Idle" || callState === "Failed") && (
              <div className="mt-6 rounded-xl border border-[#34252B] bg-[#110D10] p-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-4">
                    <label
                      htmlFor="live-country-code"
                      className="block text-[11px] font-medium text-[#B8AEB2] mb-1"
                    >
                      Country Code
                    </label>
                    <select
                      id="live-country-code"
                      value={config.countryCode}
                      onChange={(e) => updateConfigField("countryCode", e.target.value)}
                      className="w-full rounded-lg border border-[#34252B] bg-[#181316] px-2.5 py-2 text-xs text-white focus:border-[#B5122B] focus:outline-none"
                    >
                      <option value="+91">+91 (IN)</option>
                      <option value="+1">+1 (US/CA)</option>
                      <option value="+44">+44 (UK)</option>
                      <option value="+61">+61 (AU)</option>
                      <option value="+65">+65 (SG)</option>
                      <option value="+49">+49 (DE)</option>
                      <option value="+971">+971 (UAE)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-8">
                    <label
                      htmlFor="live-phone-input"
                      className="block text-[11px] font-medium text-[#B8AEB2] mb-1"
                    >
                      Recipient Phone Number for Bolna AI Call
                    </label>
                    <input
                      id="live-phone-input"
                      type="tel"
                      value={config.phoneNumber}
                      onChange={(e) => updateConfigField("phoneNumber", e.target.value)}
                      placeholder="9876543210"
                      className="w-full rounded-lg border border-[#34252B] bg-[#181316] px-3 py-2 text-xs text-white placeholder-[#797177] focus:border-[#B5122B] focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                {!config.callConsent && (
                  <label className="flex items-start gap-2.5 pt-1 cursor-pointer text-xs text-[#B8AEB2]">
                    <input
                      type="checkbox"
                      checked={config.callConsent}
                      onChange={(e) => updateConfigField("callConsent", e.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#B5122B]"
                    />
                    <span>
                      I consent to placing a live outbound Bolna AI phone interview call when I click Start Live Interview.
                    </span>
                  </label>
                )}

                <label className="flex items-start gap-2.5 pt-1 cursor-pointer text-xs text-[#B8AEB2]">
                  <input
                    type="checkbox"
                    checked={config.transcriptConsent}
                    onChange={(e) => updateConfigField("transcriptConsent", e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#B5122B]"
                  />
                  <span>
                    Save call transcript and spoken Q&amp;A responses for detailed Interview Review feedback.
                  </span>
                </label>
              </div>
            )}

            {/* Primary Call Controls */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 border-t border-[#34252B] pt-6">
              {callState === "Idle" || callState === "Failed" ? (
                <>
                  <button
                    type="button"
                    onClick={handleStartCall}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#B5122B] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E11D3F] shadow-[0_0_24px_rgba(181,18,43,0.3)]"
                  >
                    <PhoneCall className="h-4 w-4" />
                    <span>
                      {mode === "live"
                        ? "Start Live Interview"
                        : "Start Voice Interview"}
                    </span>
                  </button>
                  {mode === "live" && bolnaExecutionId && (
                    <button
                      type="button"
                      disabled={fetchingTranscript}
                      onClick={handleManualBolnaRefresh}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-3 text-xs font-semibold text-white hover:border-[#B5122B] disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>
                        {fetchingTranscript
                          ? "Checking Bolna..."
                          : "Refresh Call Status & Transcript"}
                      </span>
                    </button>
                  )}
                  <Link
                    to="/setup"
                    className="rounded-xl border border-[#34252B] bg-[#110D10] px-5 py-3 text-sm font-medium text-[#B8AEB2] hover:text-white"
                  >
                    Edit Setup
                  </Link>
                </>
              ) : isActiveCall ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleStopOrEndInterview(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#B5122B] px-6 py-3 text-sm font-semibold text-white hover:bg-[#E11D3F]"
                  >
                    <PhoneOff className="h-4 w-4" />
                    <span>Stop Call</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStopOrEndInterview(false)}
                    className="rounded-xl border border-[#34252B] bg-[#110D10] px-6 py-3 text-sm font-medium text-white hover:border-[#B5122B]"
                  >
                    End Interview
                  </button>
                </>
              ) : null}
            </div>
          </div>

          {/* Right Sidebar Stack */}
          <div className="lg:col-span-5 space-y-5">
            {/* Metadata Card */}
            <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-5 space-y-3">
              <div className="rounded-xl border border-[#34252B]/80 bg-[#110D10] px-4 py-3">
                <p className="text-[11px] text-[#797177]">Role</p>
                <p className="mt-0.5 text-sm font-semibold text-white">{roleLabel}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#34252B]/80 bg-[#110D10] px-4 py-3">
                  <p className="text-[11px] text-[#797177]">Pressure</p>
                  <p className="mt-0.5 text-sm font-semibold text-white">
                    {config.pressureMode}
                  </p>
                </div>
                <div className="rounded-xl border border-[#34252B]/80 bg-[#110D10] px-4 py-3">
                  <p className="text-[11px] text-[#797177]">Consent</p>
                  <p className="mt-0.5 text-sm font-semibold text-white">
                    {config.callConsent ? "Confirmed" : "Required"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#34252B]/80 bg-[#110D10] px-4 py-3">
                  <p className="text-[11px] text-[#797177]">Question</p>
                  <p className="mt-0.5 text-sm font-semibold text-white tabular-nums">
                    {mode === "live"
                      ? `Up to ${totalQuestions}`
                      : callState === "Idle"
                      ? `0 of ${totalQuestions}`
                      : `${Math.min(currentTurnIndex + 1, totalQuestions)} of ${totalQuestions}`}
                  </p>
                </div>
                <div className="rounded-xl border border-[#34252B]/80 bg-[#110D10] px-4 py-3">
                  <p className="text-[11px] text-[#797177]">Language</p>
                  <p className="mt-0.5 text-sm font-semibold text-white truncate">
                    {config.preferredLanguage || "English"}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#34252B]/80 bg-[#110D10] px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] text-[#797177]">Interview status</p>
                  <p className="mt-0.5 text-sm font-semibold text-white">
                    {callState}
                    {bolnaStatusRaw && mode === "live" ? ` · ${bolnaStatusRaw}` : ""}
                  </p>
                </div>
                {mode === "live" && config.phoneNumber && (
                  <div className="text-right">
                    <p className="text-[11px] text-[#797177]">Target number</p>
                    <p className="mt-0.5 text-xs font-mono text-[#B8AEB2] tabular-nums">
                      {config.phoneNumber.trim().startsWith("+")
                        ? config.phoneNumber.trim()
                        : `${config.countryCode} ${config.phoneNumber.trim()}`}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Current Question Card */}
            <div className="rounded-2xl border border-[#34252B] bg-[#181316] p-5">
              <div className="flex items-center justify-between text-xs text-[#797177] mb-3">
                <span>{mode === "live" ? "Live Call Transcript" : "Current Question"}</span>
                <span>{mode === "live" ? config.preferredLanguage || "English" : currentCategory}</span>
              </div>

              {loadingQuestion ? (
                <div className="flex items-center gap-2.5 py-6 text-sm text-[#B8AEB2]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#E11D3F]" />
                  <span>Preparing tailored interview question...</span>
                </div>
              ) : mode === "live" && isActiveCall ? (
                <p className="text-sm leading-relaxed text-[#B8AEB2]">
                  {bolnaFinalizing
                    ? "Your phone call ended. Waiting for Bolna to finish compiling your real call transcript and duration..."
                    : "Your published Bolna AI voice agent is conducting your phone interview. Execution ID: "}
                  {!bolnaFinalizing && (
                    <>
                      <span className="font-mono text-white">{bolnaExecutionId}</span>. Transcript and Q&amp;A coaching feedback will be generated automatically once the call completes.
                    </>
                  )}
                </p>
              ) : currentQuestion ? (
                <div className="space-y-3">
                  {currentAck && (
                    <p className="text-xs italic text-[#B8AEB2]">{currentAck}</p>
                  )}
                  <p className="font-display text-base font-semibold leading-relaxed text-white sm:text-lg">
                    {currentQuestion}
                  </p>
                </div>
              ) : bolnaTranscript ? (
                <div className="space-y-2">
                  <p className="text-xs text-emerald-400 font-medium">
                    Actual Bolna Call Transcript Received
                  </p>
                  <p className="text-xs leading-relaxed text-[#B8AEB2] max-h-40 overflow-y-auto whitespace-pre-wrap">
                    {bolnaTranscript}
                  </p>
                </div>
              ) : (
                <p className="text-sm leading-relaxed text-[#797177]">
                  {mode === "live" ? (
                    <>
                      Press <strong className="text-white">Start Live Interview</strong> to receive your AI phone interview via your configured Bolna agent.
                    </>
                  ) : (
                    <>
                      Press <strong className="text-white">Start Voice Interview</strong> to receive your first question.
                    </>
                  )}
                  {mode === "live" && integrations && !integrations.bolna.configured
                    ? " Note: Live Bolna credentials are not configured on the server; switch to Demo Mode to practice in your browser."
                    : ""}
                </p>
              )}
            </div>

            {/* Completed / Evaluation / Retry Card */}
            {callState === "Completed" && (
              <div className="rounded-2xl border border-[#B5122B]/60 vanta-cta-glow p-6 text-center space-y-4">
                {fetchingTranscript ? (
                  <div className="flex flex-col items-center gap-3 py-2">
                    <Loader2 className="h-6 w-6 animate-spin text-[#E11D3F]" />
                    <p className="text-sm font-medium text-white">
                      Retrieving your call transcript from Bolna...
                    </p>
                  </div>
                ) : evaluating ? (
                  <div className="flex flex-col items-center gap-3 py-2">
                    <Loader2 className="h-6 w-6 animate-spin text-[#E11D3F]" />
                    <p className="text-sm font-medium text-white">
                      Analyzing responses &amp; generating feedback...
                    </p>
                  </div>
                ) : evalError ? (
                  <div className="space-y-3 text-left">
                    <div className="flex items-start gap-2 text-xs text-[#E11D3F]">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{evalError}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {mode === "live" && bolnaTranscript && bolnaExecutionId && (
                        <button
                          type="button"
                          onClick={() =>
                            finalizeAndEvaluateLiveTranscript(
                              bolnaTranscript,
                              bolnaExecutionId,
                              elapsedSeconds
                            )
                          }
                          className="inline-flex items-center gap-2 rounded-xl bg-[#B5122B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D3F]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Retry Transcript Evaluation</span>
                        </button>
                      )}
                      {mode === "live" && bolnaExecutionId && !bolnaTranscript && (
                        <button
                          type="button"
                          onClick={handleManualBolnaRefresh}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#B5122B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D3F]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Refresh Call Status &amp; Transcript</span>
                        </button>
                      )}
                      {mode === "demo" && turns.length > 0 && (
                        <button
                          type="button"
                          onClick={() => finishDemoInterview(turns)}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#B5122B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D3F]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Retry Evaluation</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Evaluation saved</span>
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-white">
                        Interview completed!
                      </h3>
                      <p className="mt-1 text-xs text-[#B8AEB2]">
                        Ready to review how you performed?
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          savedReviewId ? `/review?id=${encodeURIComponent(savedReviewId)}` : "/review"
                        )
                      }
                      className="inline-flex items-center gap-2 rounded-xl bg-[#B5122B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#E11D3F]"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>View My Feedback</span>
                    </button>
                  </>
                )}

                <div className="border-t border-[#34252B]/80 pt-4">
                  <p className="text-xs font-medium text-[#B8AEB2] mb-3">
                    Another practice round?
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCallState("Idle");
                        setTurns([]);
                        setCurrentTurnIndex(0);
                        setCurrentQuestion("");
                        setElapsedSeconds(0);
                        setEvalError(null);
                        setBolnaTranscript(null);
                        setBolnaStatusRaw(null);
                        setBolnaExecutionId(null);
                        setBolnaFinalizing(false);
                      }}
                      className="rounded-xl bg-[#B5122B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D3F]"
                    >
                      Yes, let&apos;s practise again
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/progress")}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#34252B] bg-[#110D10] px-4 py-2 text-xs font-medium text-[#B8AEB2] hover:text-white"
                    >
                      <span>Not now</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
