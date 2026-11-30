import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.join(__dirname, ".vanta-data");
const REVIEWS_FILE = path.join(DATA_DIR, "reviews.json");

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(REVIEWS_FILE)) {
    fs.writeFileSync(REVIEWS_FILE, JSON.stringify([], null, 2), "utf-8");
  }
}

function readStoredReviews(): unknown[] {
  try {
    ensureDataDir();
    const raw = fs.readFileSync(REVIEWS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredReviews(reviews: unknown[]) {
  ensureDataDir();
  fs.writeFileSync(REVIEWS_FILE, JSON.stringify(reviews, null, 2), "utf-8");
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function mapBolnaStatus(rawStatus: string | undefined): {
  uiState: "Preparing" | "Connecting" | "Calling" | "In Conversation" | "Completed" | "Failed";
  raw: string;
  isTerminal: boolean;
  finalizing: boolean;
} {
  const s = (rawStatus || "queued").toLowerCase();
  if (s === "queued") return { uiState: "Preparing", raw: s, isTerminal: false, finalizing: false };
  if (s === "initiated") return { uiState: "Connecting", raw: s, isTerminal: false, finalizing: false };
  if (s === "ringing") return { uiState: "Calling", raw: s, isTerminal: false, finalizing: false };
  if (s === "in-progress") return { uiState: "In Conversation", raw: s, isTerminal: false, finalizing: false };
  if (s === "call-disconnected") {
    return { uiState: "In Conversation", raw: s, isTerminal: false, finalizing: true };
  }
  if (s === "completed") return { uiState: "Completed", raw: s, isTerminal: true, finalizing: false };
  if (["failed", "busy", "no-answer", "canceled", "cancelled", "error", "balance-low", "stopped"].includes(s)) {
    return { uiState: "Failed", raw: s, isTerminal: true, finalizing: false };
  }
  return { uiState: "Connecting", raw: s, isTerminal: false, finalizing: false };
}

function normalizeBolnaTranscript(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (Array.isArray(raw)) {
    const lines = raw
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          const speaker =
            (typeof obj.role === "string" && obj.role) ||
            (typeof obj.speaker === "string" && obj.speaker) ||
            "Speaker";
          const text =
            (typeof obj.content === "string" && obj.content) ||
            (typeof obj.text === "string" && obj.text) ||
            (typeof obj.message === "string" && obj.message) ||
            "";
          return text.trim() ? `${speaker}: ${text.trim()}` : "";
        }
        return "";
      })
      .filter(Boolean);
    return lines.length > 0 ? lines.join("\n") : null;
  }
  return null;
}

function sanitizeEnvSecret(raw: string | undefined): {
  value: string;
  trimmedDiffers: boolean;
  hadQuotes: boolean;
} {
  if (!raw) return { value: "", trimmedDiffers: false, hadQuotes: false };
  const trimmed = raw.trim();
  const stripped = trimmed.replace(/^["']+|["']+$/g, "").trim();
  return {
    value: stripped,
    trimmedDiffers: raw !== trimmed,
    hadQuotes: trimmed !== stripped,
  };
}

function getBolnaCredentials() {
  const keyInfo = sanitizeEnvSecret(process.env.BOLNA_API_KEY);
  const hadBearerPrefix = /^Bearer\s+/i.test(keyInfo.value);
  const apiKey = keyInfo.value.replace(/^Bearer\s+/i, "").trim();

  const agentInfo = sanitizeEnvSecret(process.env.BOLNA_AGENT_ID);
  let agentId = agentInfo.value;
  let hadUrlPrefix = false;
  const uuidMatch = agentId.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
  );
  if (uuidMatch && agentId !== uuidMatch[0]) {
    hadUrlPrefix = true;
    agentId = uuidMatch[0];
  }

  const fromInfo = sanitizeEnvSecret(process.env.BOLNA_FROM_PHONE_NUMBER);
  const fromPhoneNumber = fromInfo.value.replace(/[\s\-()]/g, "");

  return {
    apiKey,
    agentId,
    fromPhoneNumber,
    diagnostics: {
      apiKey: {
        present: Boolean(apiKey),
        trimmedDiffers: keyInfo.trimmedDiffers,
        hadQuotes: keyInfo.hadQuotes,
        hadBearerPrefix,
        length: apiKey.length,
      },
      agentId: {
        present: Boolean(agentId),
        trimmedDiffers: agentInfo.trimmedDiffers,
        hadQuotes: agentInfo.hadQuotes,
        hadUrlPrefix,
        isValidUuid:
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            agentId
          ),
        length: agentId.length,
      },
      fromPhoneNumber: {
        present: Boolean(fromPhoneNumber),
        isValidE164: /^\+[1-9]\d{6,14}$/.test(fromPhoneNumber),
      },
    },
  };
}

function formatSafeBolnaError(
  status: number,
  parsedBody: unknown,
  rawText: string
): { message: string; details: Record<string, unknown> } {
  const bodyObj =
    parsedBody && typeof parsedBody === "object"
      ? (parsedBody as Record<string, unknown>)
      : {};

  const primaryMessage =
    (typeof bodyObj.message === "string" && bodyObj.message) ||
    (typeof bodyObj.detail === "string" && bodyObj.detail) ||
    (typeof bodyObj.error === "string" && bodyObj.error) ||
    (rawText && rawText.trim().slice(0, 300)) ||
    `Bolna AI returned HTTP ${status}.`;

  const details: Record<string, unknown> = {
    httpStatus: status,
  };
  if (bodyObj.error !== undefined) details.error = bodyObj.error;
  if (bodyObj.message !== undefined) details.message = bodyObj.message;
  if (bodyObj.detail !== undefined) details.detail = bodyObj.detail;
  if (bodyObj.code !== undefined) details.code = bodyObj.code;

  return {
    message: primaryMessage,
    details,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // Health & Integration Readiness (never exposes secrets)
  app.get("/api/health", (_req, res) => {
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
    );
    const bolnaCreds = getBolnaCredentials();
    const bolnaConfigured = Boolean(bolnaCreds.apiKey && bolnaCreds.agentId);

    res.json({
      status: "ok",
      integrations: {
        gemini: {
          configured: geminiConfigured,
          label: geminiConfigured ? "Connected (Server-side)" : "Not configured",
        },
        bolna: {
          configured: bolnaConfigured,
          hasSenderNumber: bolnaCreds.diagnostics.fromPhoneNumber.present,
          label: bolnaConfigured
            ? "Ready for Live Outbound Calls"
            : "Missing BOLNA_API_KEY or BOLNA_AGENT_ID",
        },
      },
      storageMode: "local_json_and_browser",
    });
  });

  // Local Persistent Reviews CRUD
  app.get("/api/reviews", (_req, res) => {
    res.json({ reviews: readStoredReviews() });
  });

  app.post("/api/reviews", (req, res) => {
    const review = req.body?.review;
    if (!review || typeof review !== "object" || !review.id) {
      res.status(400).json({ error: "Invalid review payload." });
      return;
    }
    const existing = readStoredReviews() as Array<{ id: string }>;
    const filtered = existing.filter((r) => r.id !== review.id);
    const updated = [review, ...filtered];
    writeStoredReviews(updated);
    res.status(201).json({ review });
  });

  app.delete("/api/reviews/:id", (req, res) => {
    const { id } = req.params;
    const existing = readStoredReviews() as Array<{ id: string }>;
    const updated = existing.filter((r) => r.id !== id);
    writeStoredReviews(updated);
    res.json({ deletedId: id, count: updated.length });
  });

  app.delete("/api/reviews", (_req, res) => {
    writeStoredReviews([]);
    res.json({ cleared: true });
  });

  // AI Interviewer: Generate next contextual question or follow-up
  app.post("/api/interview/question", async (req, res) => {
    const { config, questionIndex, previousTurns } = req.body || {};
    if (!config) {
      res.status(400).json({ error: "Interview configuration is required." });
      return;
    }

    const ai = getGeminiClient();
    const roleLabel =
      config.role === "Other / Custom" && config.customRole
        ? config.customRole
        : config.desiredJobRole || config.role || "Candidate";
    const categories: string[] = Array.isArray(config.questionCategories) && config.questionCategories.length > 0
      ? config.questionCategories
      : ["Introduction", "Technical", "Behavioural"];
    const targetCategory = categories[questionIndex % categories.length];

    if (!ai) {
      res.status(503).json({
        configured: false,
        error: "GEMINI_API_KEY is not configured on the server. Using built-in demo question bank.",
        fallbackCategory: targetCategory,
      });
      return;
    }

    const personaInstruction =
      config.pressureMode === "Strict"
        ? "Adopt a direct, sharp, demanding interviewer persona. Challenge vague statements and probe for specifics without being rude or abusive."
        : config.pressureMode === "Rushed"
        ? "Adopt a fast-paced, time-conscious interviewer persona. Keep your transition brief and ask focused questions that test concise thinking under time pressure."
        : "Adopt a warm, supportive, conversational interviewer persona that encourages the candidate while maintaining professional standards.";

    const historyText = Array.isArray(previousTurns) && previousTurns.length > 0
      ? previousTurns
          .map(
            (t: { question: string; answer: string; category: string }, idx: number) =>
              `Q${idx + 1} [${t.category}]: ${t.question}\nCandidate Answer: ${t.answer || "(skipped)"}`
          )
          .join("\n\n")
      : "None yet — this is the opening question.";

    const preferredLanguage = config.preferredLanguage || "English";
    const languageInstruction =
      preferredLanguage === "Hindi"
        ? "Conduct the interview in natural spoken Hindi (written in Devanagari or natural conversational Hindi)."
        : preferredLanguage === "Hinglish (English + Hindi)"
        ? "Conduct the interview in natural conversational Hinglish (comfortable mix of English and Hindi as used in modern Indian interviews)."
        : "Conduct the interview in clear professional English.";

    const prompt = `You are an experienced human interviewer conducting a voice interview for VANTA (by Hard Talk Gym).
Candidate Profile:
- Target Role: ${roleLabel}
- Industry Track: ${config.role}
- Education: ${config.studied || "Not specified"} (${config.educationType || "Not specified"})
- Experience Level: ${config.experienceLevel || "Not specified"}
- Career Goals: ${config.careerGoals || "Not specified"}
- Interview Type: ${config.interviewType || "General"}
- Preferred Language: ${preferredLanguage}
- Question Number: ${questionIndex + 1} of ${config.questionCount || 5}
- Target Category for this question: ${targetCategory}

Language Instruction:
${languageInstruction}

Persona:
${personaInstruction}

Conversation so far:
${historyText}

Rules:
1. Ask ONE single clear interview question (or a sharp relevant follow-up if the last answer left an obvious gap and we are past question 1).
2. Never repeat a question already asked above.
3. Never reveal or provide the ideal/complete answer.
4. Keep the spoken prompt concise (1–3 sentences max) so it sounds natural over a voice call.
5. Also return a brief 1-sentence interviewer transition/acknowledgment if questionIndex > 0, or a crisp opening greeting if questionIndex === 0.`;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              acknowledgment: {
                type: Type.STRING,
                description: "Brief natural spoken transition before asking the question.",
              },
              question: {
                type: Type.STRING,
                description: "The single interview question to ask the candidate.",
              },
              category: {
                type: Type.STRING,
                description: "Question category label.",
              },
            },
            required: ["acknowledgment", "question", "category"],
          },
        },
      });

      const parsed = JSON.parse((response.text || "{}").trim());
      res.json({
        configured: true,
        acknowledgment: parsed.acknowledgment || "",
        question: parsed.question,
        category: parsed.category || targetCategory,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to generate question.";
      res.status(502).json({ error: message });
    }
  });

  // AI Feedback Engine: Structured evaluation of actual candidate responses (supports both Demo turns and raw Bolna call transcripts)
  app.post("/api/interview/evaluate", async (req, res) => {
    const { config, turns, rawTranscript, transcriptConsented } = req.body || {};
    const hasRawTranscript =
      typeof rawTranscript === "string" && rawTranscript.trim().length > 0;

    if (!config || (!Array.isArray(turns) && !hasRawTranscript)) {
      res.status(400).json({
        error: "Configuration and either interview turns or a call transcript are required.",
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        configured: false,
        error: "GEMINI_API_KEY is unavailable on the server. AI evaluation could not run.",
      });
      return;
    }

    const roleLabel =
      config.role === "Other / Custom" && config.customRole
        ? config.customRole
        : config.desiredJobRole || config.role || "Candidate";
    const preferredLanguage = config.preferredLanguage || "English";

    if (hasRawTranscript) {
      const prompt = `You are the VANTA AI Interview Coach (Hard Talk Gym). You are analyzing an ACTUAL recorded phone interview transcript from a live Bolna AI voice call.
Context:
- Target Role: ${roleLabel}
- Experience Level: ${config.experienceLevel || "Not specified"}
- Pressure Mode: ${config.pressureMode || "Friendly"}
- Preferred Language: ${preferredLanguage}
- Transcript Storage Consented: ${Boolean(transcriptConsented)}

Actual Call Transcript:
${rawTranscript.trim()}

CRITICAL RULES:
1. Extract the actual question-and-answer turns from the transcript above (ignore pure connection pleasantries like "hello can you hear me" unless they contain an actual intro question). Preserve the candidate's actual spoken words faithfully (whether spoken in English, Hindi, or mixed Hinglish).
2. Never invent questions, facts, examples, or candidate statements that do not appear in the transcript.
3. For each extracted Q&A turn, generate:
   - turnId: unique string like "live-turn-1", "live-turn-2", ...
   - category: one of "Introduction", "Background", "Technical", "Behavioural", "Situational", "HR Basics", "Career Goals", "Curveball Questions", "Questions for the Interviewer"
   - question: the actual question the interviewer asked
   - answer: the candidate's actual response from the transcript (or "[NO RESPONSE PROVIDED]" if unanswered)
   - evaluated: true if candidate responded meaningfully, false otherwise
   - score: 0 to 100 integer (null if evaluated=false)
   - scoringExplanation: 1-2 crisp sentences explaining why this score was earned based on their actual response
   - strength: ONE genuine, specific strength observed in their response
   - hints: 2 to 3 concise coaching hints using ONLY these exact labels: "Try This", "Think About This", "Consider Adding". Never write a complete replacement answer.
4. Compute overallScore (average of evaluated turn scores, 0-100), overallSummary (2-3 sentences), recurringStrengths (2-3 short phrases), and areasToImprove (2-3 short phrases).`;

      try {
        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallScore: { type: Type.INTEGER },
                overallSummary: { type: Type.STRING },
                recurringStrengths: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                areasToImprove: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                parsedTurns: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      turnId: { type: Type.STRING },
                      category: { type: Type.STRING },
                      question: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      evaluated: { type: Type.BOOLEAN },
                      score: { type: Type.INTEGER, nullable: true },
                      scoringExplanation: { type: Type.STRING },
                      strength: { type: Type.STRING },
                      hints: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            label: { type: Type.STRING },
                            text: { type: Type.STRING },
                          },
                          required: ["label", "text"],
                        },
                      },
                    },
                    required: [
                      "turnId",
                      "category",
                      "question",
                      "answer",
                      "evaluated",
                      "scoringExplanation",
                      "strength",
                      "hints",
                    ],
                  },
                },
              },
              required: [
                "overallScore",
                "overallSummary",
                "recurringStrengths",
                "areasToImprove",
                "parsedTurns",
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text || "{}").trim());
        const parsedTurns = Array.isArray(parsed.parsedTurns)
          ? parsed.parsedTurns
          : [];
        res.json({
          evaluation: {
            overallScore: parsed.overallScore,
            overallSummary: parsed.overallSummary,
            recurringStrengths: parsed.recurringStrengths,
            areasToImprove: parsed.areasToImprove,
            evaluations: parsedTurns.map((pt: Record<string, unknown>) => ({
              turnId: pt.turnId,
              evaluated: pt.evaluated,
              score: pt.score ?? null,
              scoringExplanation: pt.scoringExplanation,
              strength: pt.strength,
              hints: pt.hints,
            })),
          },
          parsedTurns: parsedTurns.map(
            (pt: Record<string, unknown>, idx: number) => ({
              id: String(pt.turnId || `live-turn-${idx + 1}`),
              questionNumber: idx + 1,
              category: String(pt.category || "General"),
              question: String(pt.question || ""),
              answer: String(pt.answer || ""),
            })
          ),
        });
        return;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Live transcript evaluation failed.";
        res.status(502).json({ error: message });
        return;
      }
    }

    const answeredTurns = turns.filter(
      (t: { answer?: string }) => typeof t.answer === "string" && t.answer.trim().length > 0
    );

    if (answeredTurns.length === 0) {
      res.status(400).json({
        error: "No spoken or written candidate responses were recorded to evaluate.",
      });
      return;
    }

    const turnsBlock = turns
      .map(
        (t: { id: string; category: string; question: string; answer: string }, idx: number) =>
          `Turn ${idx + 1} (id: "${t.id}", category: "${t.category}"):\nQuestion: ${t.question}\nCandidate Actual Response: ${
            t.answer && t.answer.trim() ? t.answer.trim() : "[NO RESPONSE PROVIDED]"
          }`
      )
      .join("\n\n---\n\n");

    const prompt = `You are the VANTA AI Interview Coach (Hard Talk Gym). Evaluate ONLY the candidate's actual responses below.
Context:
- Target Role: ${roleLabel}
- Experience Level: ${config.experienceLevel || "Not specified"}
- Pressure Mode: ${config.pressureMode}
- Preferred Language: ${preferredLanguage}
- Transcript Storage Consented: ${Boolean(transcriptConsented)}

Turns to Evaluate:
${turnsBlock}

Evaluation Criteria:
- Relevance to the question asked
- Clarity & conciseness
- Communication & confidence
- Structure (e.g. STAR / logical flow)
- Specific examples & measurable outcomes
- Technical / domain accuracy where applicable

CRITICAL RULES:
1. Never invent facts, examples, or answers the candidate did not say.
2. If a turn says "[NO RESPONSE PROVIDED]", mark evaluated=false, score=null, strength="No response submitted for this question.", and give 2 brief hints on how to approach the question. Do NOT fabricate a score for unanswered questions.
3. Evaluate responses fairly regardless of whether the candidate answered in English, Hindi, or mixed Hinglish.
4. For every answered turn, provide:
   - score (0 to 100 integer)
   - scoringExplanation (1-2 crisp sentences explaining why this score was earned based on actual words)
   - strength (ONE genuine, specific strength observed in their answer)
   - hints: array of 2 to 3 concise coaching hints using ONLY these exact labels: "Try This", "Think About This", "Consider Adding". Vary the advice per question so hints are never repetitive boilerplate. Never write a complete replacement answer.
5. Compute an overallScore (average of evaluated turn scores, 0-100), overallSummary (2-3 sentences), recurringStrengths (2-3 short phrases), and areasToImprove (2-3 short phrases).`;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallScore: { type: Type.INTEGER },
              overallSummary: { type: Type.STRING },
              recurringStrengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              areasToImprove: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              evaluations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    turnId: { type: Type.STRING },
                    evaluated: { type: Type.BOOLEAN },
                    score: { type: Type.INTEGER, nullable: true },
                    scoringExplanation: { type: Type.STRING },
                    strength: { type: Type.STRING },
                    hints: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          label: { type: Type.STRING },
                          text: { type: Type.STRING },
                        },
                        required: ["label", "text"],
                      },
                    },
                  },
                  required: ["turnId", "evaluated", "scoringExplanation", "strength", "hints"],
                },
              },
            },
            required: [
              "overallScore",
              "overallSummary",
              "recurringStrengths",
              "areasToImprove",
              "evaluations",
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || "{}").trim());
      res.json({ evaluation: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Evaluation failed.";
      res.status(502).json({ error: message });
    }
  });

  // Audio Transcription fallback using Gemini (when browser SpeechRecognition isn't available)
  app.post("/api/interview/transcribe", async (req, res) => {
    const { audioBase64, mimeType } = req.body || {};
    if (!audioBase64) {
      res.status(400).json({ error: "Audio data is required." });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: "GEMINI_API_KEY is not configured for server audio transcription." });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || "audio/webm",
                data: audioBase64,
              },
            },
            {
              text: "Transcribe the spoken interview response accurately (the speaker may speak in English, Hindi, or mixed Hinglish). Return only the spoken words cleanly punctuated.",
            },
          ],
        },
      });

      res.json({ transcript: (response.text || "").trim() });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Transcription failed.";
      res.status(502).json({ error: message });
    }
  });

  // Read-only Bolna Agent Diagnostic (never places calls, never exposes secrets)
  app.get("/api/bolna/diagnose", async (_req, res) => {
    const creds = getBolnaCredentials();
    if (!creds.apiKey || !creds.agentId) {
      res.status(503).json({
        configured: false,
        diagnostics: creds.diagnostics,
        error: "BOLNA_API_KEY or BOLNA_AGENT_ID is missing.",
      });
      return;
    }

    try {
      const [agentRes, allAgentsRes] = await Promise.all([
        fetch(
          `https://api.bolna.ai/v2/agent/${encodeURIComponent(creds.agentId)}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${creds.apiKey}`,
            },
          }
        ),
        fetch("https://api.bolna.ai/v2/agent/all", {
          method: "GET",
          headers: {
            Authorization: `Bearer ${creds.apiKey}`,
          },
        }),
      ]);

      const agentText = await agentRes.text();
      let agentJson: unknown = null;
      try {
        agentJson = JSON.parse(agentText);
      } catch {
        agentJson = null;
      }

      const allAgentsText = await allAgentsRes.text();
      let allAgentsJson: unknown = null;
      try {
        allAgentsJson = JSON.parse(allAgentsText);
      } catch {
        allAgentsJson = null;
      }

      const agentsList = Array.isArray(allAgentsJson) ? allAgentsJson : [];
      const agentFoundInAccount = agentsList.some(
        (a: Record<string, unknown>) =>
          a?.id === creds.agentId || a?.agent_id === creds.agentId
      );

      res.json({
        configured: true,
        diagnostics: creds.diagnostics,
        agentLookup: {
          httpStatus: agentRes.status,
          ok: agentRes.ok,
          agentStatus:
            agentJson && typeof agentJson === "object"
              ? (agentJson as Record<string, unknown>).agent_status ??
                (agentJson as Record<string, unknown>).status ??
                null
              : null,
          error: !agentRes.ok
            ? formatSafeBolnaError(agentRes.status, agentJson, agentText)
            : null,
        },
        accountAgentsSummary: {
          httpStatus: allAgentsRes.status,
          ok: allAgentsRes.ok,
          totalAgentsInAccount: agentsList.length,
          configuredAgentExistsInAccount: agentFoundInAccount,
          error: !allAgentsRes.ok
            ? formatSafeBolnaError(
                allAgentsRes.status,
                allAgentsJson,
                allAgentsText
              )
            : null,
        },
      });
    } catch (err) {
      res.status(502).json({
        configured: true,
        diagnostics: creds.diagnostics,
        error:
          err instanceof Error
            ? err.message
            : "Failed to reach Bolna AI diagnostic endpoint.",
      });
    }
  });

  // Bolna AI Official Outbound Call Endpoint: POST https://api.bolna.ai/call
  app.post("/api/bolna/call", async (req, res) => {
    const { config } = req.body || {};

    if (!config) {
      res.status(400).json({ error: "Interview configuration is required." });
      return;
    }
    if (config.callConsent !== true) {
      res.status(403).json({
        error: "Explicit user consent for receiving an AI-powered interview call is required before placing any call.",
      });
      return;
    }

    const rawPhoneInput = String(config.phoneNumber || "").trim();
    const combinedPhone = rawPhoneInput.startsWith("+")
      ? rawPhoneInput
      : `${config.countryCode || ""}${rawPhoneInput}`;
    const fullPhone = combinedPhone.replace(/[\s\-()]/g, "");
    if (!/^\+[1-9]\d{6,14}$/.test(fullPhone)) {
      res.status(400).json({
        error: "A valid phone number in E.164 international format (e.g. +14155552671 or +919876543210) is required.",
      });
      return;
    }

    const creds = getBolnaCredentials();

    if (!creds.apiKey || !creds.agentId) {
      res.status(503).json({
        configured: false,
        error:
          "Bolna AI credentials (BOLNA_API_KEY and BOLNA_AGENT_ID) are not configured on the server. Please add them to environment variables or switch to Demo Mode.",
      });
      return;
    }

    if (!creds.diagnostics.agentId.isValidUuid) {
      res.status(400).json({
        configured: true,
        error:
          "The configured BOLNA_AGENT_ID does not appear to be a valid UUID. Please check Google AI Studio Secrets for extra characters or an incomplete ID.",
        bolnaError: {
          httpStatus: 400,
          message: "Invalid BOLNA_AGENT_ID format (expected UUID).",
        },
      });
      return;
    }

    const roleLabel =
      config.role === "Other / Custom" && config.customRole
        ? config.customRole
        : config.desiredJobRole || config.role;

    const preferredLanguage = config.preferredLanguage || "English";
    const payload: Record<string, unknown> = {
      agent_id: creds.agentId,
      recipient_phone_number: fullPhone,
      user_data: {
        role: roleLabel,
        industry_track: config.role,
        education: config.studied,
        education_type: config.educationType,
        experience_level: config.experienceLevel,
        career_goals: config.careerGoals,
        interview_type: config.interviewType,
        pressure_mode: config.pressureMode,
        preferred_language: preferredLanguage,
        language: preferredLanguage === "Hindi" ? "hi" : "en",
        question_categories: (config.questionCategories || []).join(", "),
        question_count: String(config.questionCount || 5),
        retry_weak_answers: String(Boolean(config.retryWeakAnswers)),
      },
    };

    if (creds.fromPhoneNumber && creds.diagnostics.fromPhoneNumber.isValidE164) {
      payload.from_phone_number = creds.fromPhoneNumber;
    }

    try {
      const bolnaResponse = await fetch("https://api.bolna.ai/call", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const rawText = await bolnaResponse.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }

      if (!bolnaResponse.ok) {
        const safeErr = formatSafeBolnaError(bolnaResponse.status, data, rawText);
        const isAgentNotFound =
          safeErr.message.toLowerCase().includes("agent not found") ||
          (bolnaResponse.status === 404 &&
            safeErr.message.toLowerCase().includes("agent"));

        res.status(bolnaResponse.status).json({
          configured: true,
          error: isAgentNotFound
            ? `Bolna AI error (${bolnaResponse.status}): ${safeErr.message}. Verify that BOLNA_AGENT_ID belongs to the same Bolna account as BOLNA_API_KEY and is active.`
            : `Bolna AI error (${bolnaResponse.status}): ${safeErr.message}`,
          bolnaError: safeErr.details,
        });
        return;
      }

      const executionId = data?.execution_id || data?.call_id || data?.id;
      res.json({
        configured: true,
        execution_id: executionId,
        status: data?.status || "queued",
        uiState: "Preparing",
        raw: data,
      });
    } catch (err) {
      res.status(502).json({
        configured: true,
        error: err instanceof Error ? err.message : "Failed to connect to Bolna AI API.",
      });
    }
  });

  // Bolna AI Official Execution Status & Transcript Endpoint: GET https://api.bolna.ai/executions/{execution_id}
  app.get("/api/bolna/executions/:executionId", async (req, res) => {
    const { executionId } = req.params;
    const creds = getBolnaCredentials();

    if (!creds.apiKey) {
      res.status(503).json({
        configured: false,
        error: "BOLNA_API_KEY is not configured on the server.",
      });
      return;
    }

    try {
      const response = await fetch(
        `https://api.bolna.ai/executions/${encodeURIComponent(executionId)}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${creds.apiKey}`,
          },
        }
      );

      const rawText = await response.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }

      if (!response.ok) {
        const safeErr = formatSafeBolnaError(response.status, data, rawText);
        res.status(response.status).json({
          error: safeErr.message,
          bolnaError: safeErr.details,
        });
        return;
      }

      const mapped = mapBolnaStatus(
        typeof data?.status === "string" ? data.status : undefined
      );
      const normalizedTranscript = normalizeBolnaTranscript(data?.transcript);
      res.json({
        execution_id: executionId,
        status: data?.status,
        uiState: mapped.uiState,
        isTerminal: mapped.isTerminal,
        finalizing: mapped.finalizing,
        conversation_duration: data?.conversation_duration ?? null,
        transcript:
          mapped.raw === "completed" || mapped.raw === "call-disconnected"
            ? normalizedTranscript
            : null,
        extracted_data: data?.extracted_data ?? null,
        error_message: data?.error_message ?? null,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Network error polling Bolna execution.",
      });
    }
  });

  // Vite dev middleware or static production serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VANTA server running at http://localhost:${PORT}`);
  });
}

startServer();
