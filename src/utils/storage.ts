import { InterviewConfig, InterviewReview, UserProfile } from "../types/vanta";

const CONFIG_KEY = "vanta_interview_config_v1";
const REVIEWS_KEY = "vanta_interview_reviews_v1";
const PROFILE_KEY = "vanta_user_profile_v1";

export const DEFAULT_CONFIG: InterviewConfig = {
  studied: "",
  educationType: "Bachelor's Degree",
  experienceLevel: "1–3 Years",
  desiredJobRole: "",
  careerGoals: "",
  interviewType: "Mixed (Technical + Behavioural)",
  role: "Technology",
  customRole: "",
  pressureMode: "Friendly",
  questionCategories: ["Introduction", "Technical", "Behavioural"],
  preferredLanguage: "English",
  countryCode: "+91",
  phoneNumber: "",
  questionCount: 5,
  callbackPreference: "Web Voice Only",
  retryWeakAnswers: true,
  callConsent: false,
  transcriptConsent: false,
};

export const DEFAULT_PROFILE: UserProfile = {
  displayName: "Candidate",
  targetIndustry: "Technology",
  showDemoData: true,
  voiceAudioEnabled: true,
};

export function loadInterviewConfig(): InterviewConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      // Consents must remain explicitly unchecked by default unless user checks them in current setup
      callConsent: Boolean(parsed.callConsent),
      transcriptConsent: Boolean(parsed.transcriptConsent),
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveInterviewConfig(config: InterviewConfig): void {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota failures
  }
}

export function loadUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage failures
  }
}

export function loadLocalReviews(): InterviewReview[] {
  try {
    const raw = localStorage.getItem(REVIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalReviews(reviews: InterviewReview[]): void {
  try {
    localStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));
  } catch {
    // ignore storage failures
  }
}

export async function fetchAllUserReviews(): Promise<InterviewReview[]> {
  const local = loadLocalReviews();
  try {
    const res = await fetch("/api/reviews");
    if (!res.ok) return local;
    const data = await res.json();
    const serverReviews: InterviewReview[] = Array.isArray(data.reviews) ? data.reviews : [];
    const mergedMap = new Map<string, InterviewReview>();
    [...serverReviews, ...local].forEach((r) => {
      if (r && r.id) mergedMap.set(r.id, r);
    });
    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    saveLocalReviews(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function persistReview(review: InterviewReview): Promise<void> {
  const local = loadLocalReviews().filter((r) => r.id !== review.id);
  saveLocalReviews([review, ...local]);
  try {
    await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ review }),
    });
  } catch {
    // Local cache retains review even if server request fails
  }
}

export async function removeReviewById(id: string): Promise<void> {
  const local = loadLocalReviews().filter((r) => r.id !== id);
  saveLocalReviews(local);
  try {
    await fetch(`/api/reviews/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch {
    // ignore network error
  }
}

export async function clearAllUserReviews(): Promise<void> {
  saveLocalReviews([]);
  try {
    await fetch("/api/reviews", { method: "DELETE" });
  } catch {
    // ignore network error
  }
}
