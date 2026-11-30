export type PressureMode = "Friendly" | "Strict" | "Rushed";

export type QuestionCategory =
  | "Introduction"
  | "Background"
  | "Technical"
  | "Behavioural"
  | "Situational"
  | "HR Basics"
  | "Career Goals"
  | "Curveball Questions"
  | "Questions for the Interviewer";

export type RoleCategory =
  | "Technology"
  | "Business"
  | "Creative"
  | "Teaching"
  | "Healthcare"
  | "Government Exams"
  | "Startups"
  | "Other / Custom";

export type CallUIState =
  | "Idle"
  | "Preparing"
  | "Connecting"
  | "Calling"
  | "In Conversation"
  | "Completed"
  | "Failed";

export type InterviewMode = "demo" | "live";

export type InterviewLanguage = "English" | "Hindi" | "Hinglish (English + Hindi)";

export interface InterviewConfig {
  studied: string;
  educationType: string;
  experienceLevel: string;
  desiredJobRole: string;
  careerGoals: string;
  interviewType: string;
  role: RoleCategory;
  customRole: string;
  pressureMode: PressureMode;
  questionCategories: QuestionCategory[];
  preferredLanguage: InterviewLanguage;
  countryCode: string;
  phoneNumber: string;
  questionCount: number;
  callbackPreference: "Immediate" | "In 15 Minutes" | "Scheduled Window" | "Web Voice Only";
  retryWeakAnswers: boolean;
  callConsent: boolean;
  transcriptConsent: boolean;
  focusQuestion?: {
    question: string;
    category: QuestionCategory;
  };
}

export interface CoachingHint {
  label: "Try This" | "Think About This" | "Consider Adding";
  text: string;
}

export interface TurnEvaluation {
  turnId: string;
  evaluated: boolean;
  score: number | null;
  scoringExplanation: string;
  strength: string;
  hints: CoachingHint[];
}

export interface InterviewTurn {
  id: string;
  questionNumber: number;
  category: QuestionCategory | string;
  acknowledgment?: string;
  question: string;
  answer: string;
  durationSeconds?: number;
  evaluation?: TurnEvaluation;
}

export interface InterviewReview {
  id: string;
  createdAt: string;
  role: string;
  industryTrack: RoleCategory | string;
  pressureMode: PressureMode;
  interviewType: string;
  mode: InterviewMode;
  isDemoData?: boolean;
  transcriptConsented: boolean;
  fullTranscript?: string;
  questionsAnswered: number;
  totalQuestions: number;
  overallScore: number | null;
  overallSummary: string;
  recurringStrengths: string[];
  areasToImprove: string[];
  turns: InterviewTurn[];
  bolnaExecutionId?: string;
  preferredLanguage?: InterviewLanguage;
  durationSeconds: number;
}

export interface UserProfile {
  displayName: string;
  targetIndustry: string;
  showDemoData: boolean;
  voiceAudioEnabled: boolean;
}

export interface IntegrationStatus {
  gemini: { configured: boolean; label: string };
  bolna: { configured: boolean; hasSenderNumber: boolean; label: string };
}
