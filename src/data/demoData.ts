import { InterviewReview, QuestionCategory } from "../types/vanta";

export const DEMO_SAMPLE_REVIEWS: InterviewReview[] = [
  {
    id: "demo-review-1",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    role: "Software Developer",
    industryTrack: "Technology",
    pressureMode: "Strict",
    interviewType: "Technical + Behavioural",
    mode: "demo",
    isDemoData: true,
    transcriptConsented: true,
    fullTranscript:
      "Interviewer: Tell me about a challenging technical problem you solved and how you approached it.\nCandidate: On our payments service, we hit a sudden latency spike during peak traffic. I profiled the database queries, noticed missing composite indexes and an N+1 loop in the order lookup, added Redis caching for read-heavy endpoints, and cut p95 latency from 920ms down to 110ms.\n\nInterviewer: How do you decide when to refactor legacy code versus shipping a quick fix?\nCandidate: I look at blast radius and frequency of change. If it's a hot path we touch every sprint, I'll carve out time to refactor with tests. If it's isolated and low risk, I fix the bug and document tech debt.",
    questionsAnswered: 3,
    totalQuestions: 3,
    overallScore: 78,
    overallSummary:
      "DEMO DATA: Strong technical clarity with real metrics in your debugging story. Tighten structure under strict follow-up pressure by stating the initial constraint faster.",
    recurringStrengths: [
      "Clear communication with concrete metrics",
      "Pragmatic trade-off reasoning",
    ],
    areasToImprove: [
      "Answer structure under strict follow-ups",
      "Deeper edge-case verification details",
    ],
    durationSeconds: 225,
    turns: [
      {
        id: "demo-1-t1",
        questionNumber: 1,
        category: "Technical",
        question:
          "Tell me about a challenging technical problem you solved and how you approached it.",
        answer:
          "On our payments service, we hit a sudden latency spike during peak traffic. I profiled the database queries, noticed missing composite indexes and an N+1 loop in the order lookup, added Redis caching for read-heavy endpoints, and cut p95 latency from 920ms down to 110ms.",
        evaluation: {
          turnId: "demo-1-t1",
          evaluated: true,
          score: 82,
          scoringExplanation:
            "Concrete root-cause diagnosis and quantifiable outcome (920ms to 110ms p95 latency). Could briefly clarify cache invalidation strategy.",
          strength:
            "Quantified the impact clearly and explained the exact diagnostic steps taken.",
          hints: [
            {
              label: "Try This",
              text: "Lead with the business stakes in the first 10 seconds before diving into query profiling.",
            },
            {
              label: "Consider Adding",
              text: "Mention how you prevented stale reads when introducing Redis caching.",
            },
            {
              label: "Think About This",
              text: "What monitoring or alert verified the fix held over subsequent traffic peaks?",
            },
          ],
        },
      },
      {
        id: "demo-1-t2",
        questionNumber: 2,
        category: "Situational",
        question:
          "How do you decide when to refactor legacy code versus shipping a quick fix?",
        answer:
          "I look at blast radius and frequency of change. If it's a hot path we touch every sprint, I'll carve out time to refactor with tests. If it's isolated and low risk, I fix the bug and document tech debt.",
        evaluation: {
          turnId: "demo-1-t2",
          evaluated: true,
          score: 79,
          scoringExplanation:
            "Sound engineering judgment balancing velocity and maintainability, though a brief real example would anchor it further.",
          strength:
            "Crisp decision framework framed around blast radius and change frequency.",
          hints: [
            {
              label: "Consider Adding",
              text: "Pair your framework with a 15-second real example where you negotiated refactor time with product.",
            },
            {
              label: "Think About This",
              text: "How do you make sure documented tech debt actually gets prioritized later?",
            },
          ],
        },
      },
      {
        id: "demo-1-t3",
        questionNumber: 3,
        category: "Behavioural",
        question:
          "Tell me about a time a teammate disagreed strongly with your architectural choice.",
        answer:
          "During a migration to microservices, a senior engineer preferred keeping a shared database. I wrote a short RFC comparing coupling risks and deployment independence, and we ran a 2-day spike that proved separate schemas were safer.",
        evaluation: {
          turnId: "demo-1-t3",
          evaluated: true,
          score: 73,
          scoringExplanation:
            "Shows collaborative conflict resolution via RFC and spike, but misses what you learned from their perspective.",
          strength:
            "Used an objective spike and written RFC rather than turning the disagreement personal.",
          hints: [
            {
              label: "Try This",
              text: "Explicitly acknowledge the valid concern your teammate raised before describing your solution.",
            },
            {
              label: "Consider Adding",
              text: "Share what compromise or safeguard you adopted from their feedback.",
            },
          ],
        },
      },
    ],
  },
  {
    id: "demo-review-2",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    role: "Data Analyst",
    industryTrack: "Business",
    pressureMode: "Friendly",
    interviewType: "Case & Analytical",
    mode: "demo",
    isDemoData: true,
    transcriptConsented: true,
    fullTranscript:
      "Interviewer: Walk me through your background and what drew you to analytics.\nCandidate: I studied economics and got hooked on turning messy survey data into clear product decisions during my internship.\n\nInterviewer: Suppose weekly active users dropped 14% overnight. How do you investigate?\nCandidate: First I check tracking pipeline health and timezone shifts, then segment by platform, region, and user cohort to isolate where the drop happened.",
    questionsAnswered: 2,
    totalQuestions: 2,
    overallScore: 74,
    overallSummary:
      "DEMO DATA: Warm, structured diagnostic thinking. Adding stakeholder communication details and concrete SQL/BI examples will lift your score.",
    recurringStrengths: [
      "Structured diagnostic funnel",
      "Calm conversational delivery",
    ],
    areasToImprove: [
      "Connecting background story to target role",
      "Naming concrete analytical tools and checks",
    ],
    durationSeconds: 185,
    turns: [
      {
        id: "demo-2-t1",
        questionNumber: 1,
        category: "Introduction",
        question:
          "Walk me through your background and what drew you to analytics.",
        answer:
          "I studied economics and got hooked on turning messy survey data into clear product decisions during my internship.",
        evaluation: {
          turnId: "demo-2-t1",
          evaluated: true,
          score: 70,
          scoringExplanation:
            "Authentic motivation, but brief for an opening pitch and lacks a specific internship outcome.",
          strength: "Clear link between your academic economics foundation and product impact.",
          hints: [
            {
              label: "Consider Adding",
              text: "Name one specific product decision your internship analysis directly influenced.",
            },
            {
              label: "Try This",
              text: "Close your introduction with why this specific analyst role is your next logical step.",
            },
          ],
        },
      },
      {
        id: "demo-2-t2",
        questionNumber: 2,
        category: "Technical",
        question:
          "Suppose weekly active users dropped 14% overnight. How do you investigate?",
        answer:
          "First I check tracking pipeline health and timezone shifts, then segment by platform, region, and user cohort to isolate where the drop happened.",
        evaluation: {
          turnId: "demo-2-t2",
          evaluated: true,
          score: 78,
          scoringExplanation:
            "Smart instinct to rule out instrumentation bugs before assuming behavioral drop. Needs stakeholder alignment step.",
          strength: "Prioritized data-quality and logging verification before jumping to conclusions.",
          hints: [
            {
              label: "Think About This",
              text: "How would you communicate an unverified 14% drop to anxious leadership in the first hour?",
            },
            {
              label: "Consider Adding",
              text: "Mention checking external triggers like app releases, outages, or seasonal holidays.",
            },
          ],
        },
      },
    ],
  },
  {
    id: "demo-review-3",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 140).toISOString(),
    role: "Product Designer",
    industryTrack: "Creative",
    pressureMode: "Rushed",
    interviewType: "Portfolio & Product Sense",
    mode: "demo",
    isDemoData: true,
    transcriptConsented: true,
    fullTranscript:
      "Interviewer: You have 60 seconds: how do you prioritize accessibility when shipping on a tight sprint?\nCandidate: I bake contrast tokens and keyboard focus states into our base Figma components from day one so accessibility isn't an extra sprint ticket.",
    questionsAnswered: 2,
    totalQuestions: 2,
    overallScore: 69,
    overallSummary:
      "DEMO DATA: Strong systemic thinking under rushed pacing. Watch out for cutting answers too short before giving one supporting proof point.",
    recurringStrengths: ["System-level design habits", "Composure under fast pacing"],
    areasToImprove: ["Pacing precision under time pressure", "User testing evidence"],
    durationSeconds: 140,
    turns: [
      {
        id: "demo-3-t1",
        questionNumber: 1,
        category: "Career Goals",
        question:
          "Where do you want to grow most as a designer over the next two years?",
        answer:
          "I want to own end-to-end zero-to-one product bets and work closer with engineering on design systems.",
        evaluation: {
          turnId: "demo-3-t1",
          evaluated: true,
          score: 66,
          scoringExplanation:
            "Clear ambition, though slightly generic without referencing a skill gap you are actively closing.",
          strength: "Balances product ownership with cross-functional systems collaboration.",
          hints: [
            {
              label: "Try This",
              text: "Tie your 2-year goal to a real habit you're practicing now, like prototyping in code or running discovery interviews.",
            },
            {
              label: "Think About This",
              text: "How does this specific company's product stage match that growth direction?",
            },
          ],
        },
      },
      {
        id: "demo-3-t2",
        questionNumber: 2,
        category: "HR Basics",
        question:
          "You have 60 seconds: how do you prioritize accessibility when shipping on a tight sprint?",
        answer:
          "I bake contrast tokens and keyboard focus states into our base Figma components from day one so accessibility isn't an extra sprint ticket.",
        evaluation: {
          turnId: "demo-3-t2",
          evaluated: true,
          score: 72,
          scoringExplanation:
            "Concise and practical under rushed constraints; adding one audit step with engineering would round it out.",
          strength: "Preventative workflow mindset via design tokens rather than late-stage retrofits.",
          hints: [
            {
              label: "Consider Adding",
              text: "Mention a quick pre-handoff check like screen-reader tab order verification.",
            },
            {
              label: "Think About This",
              text: "What do you do when a product manager asks to ship a non-compliant component?",
            },
          ],
        },
      },
    ],
  },
];

export const FALLBACK_QUESTION_BANK: Record<QuestionCategory, string[]> = {
  Introduction: [
    "Walk me through your background and what led you to pursue this role.",
    "Give me a concise 60-second overview of your experience and core strengths.",
  ],
  Background: [
    "Which past project or academic experience best prepared you for this position, and why?",
    "Tell me about a pivotal transition or decision in your career or studies so far.",
  ],
  Technical: [
    "Tell me about a challenging problem you solved recently and walk me through your exact reasoning.",
    "Explain a core concept in your field as if you were onboarding a sharp new teammate.",
  ],
  Behavioural: [
    "Tell me about a time you received tough feedback. How did you respond and what changed afterward?",
    "Describe a situation where you had to align people with conflicting priorities.",
  ],
  Situational: [
    "Imagine you realize two days before a deadline that a key deliverable won't meet quality standards. What do you do?",
    "If you were handed an ambiguous goal with minimal guidance on day one, how would you structure your first week?",
  ],
  "HR Basics": [
    "Why this role right now, and what kind of team environment brings out your best work?",
    "How do you handle competing deadlines when everything is marked urgent?",
  ],
  "Career Goals": [
    "What are you looking forward to learning or mastering in your next role?",
    "Where do you see your strengths compounding over the next two to three years?",
  ],
  "Curveball Questions": [
    "What is an unpopular opinion you hold in your discipline, and what evidence backs it up?",
    "If you could redo one decision from your last major project, what would you change and why?",
  ],
  "Questions for the Interviewer": [
    "Flip the table for a moment — what are the two sharpest questions you would ask your interviewer to evaluate this team?",
    "What would you ask a hiring manager to know whether you'd thrive in the first 90 days?",
  ],
};
