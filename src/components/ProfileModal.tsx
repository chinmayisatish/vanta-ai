import React, { useEffect, useState } from "react";
import { X, CheckCircle2, AlertCircle, Volume2, Database } from "lucide-react";
import { IntegrationStatus, UserProfile } from "../types/vanta";

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onSaveProfile: (updated: UserProfile) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  onSaveProfile,
}) => {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoadingHealth(true);
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.integrations) {
          setIntegrations(data.integrations);
        }
      })
      .catch(() => {
        // leave null on error
      })
      .finally(() => {
        if (active) setLoadingHealth(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      ...draft,
      displayName: draft.displayName.trim() || "Candidate",
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#34252B] bg-[#181316] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#34252B] pb-4">
          <div>
            <h2
              id="profile-modal-title"
              className="font-display text-lg font-semibold text-white"
            >
              Candidate Profile &amp; Settings
            </h2>
            <p className="mt-1 text-xs text-[#B8AEB2]">
              Manage your practice preferences and check server integration readiness.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-[#B8AEB2] hover:bg-[#21191E] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-medium text-[#B8AEB2] mb-1.5"
              >
                Display Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={draft.displayName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, displayName: e.target.value }))
                }
                placeholder="Your name"
                className="w-full rounded-lg border border-[#34252B] bg-[#110D10] px-3 py-2 text-sm text-white placeholder-[#797177] focus:border-[#B5122B] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-industry"
                className="block text-xs font-medium text-[#B8AEB2] mb-1.5"
              >
                Target Track
              </label>
              <select
                id="profile-industry"
                value={draft.targetIndustry}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, targetIndustry: e.target.value }))
                }
                className="w-full rounded-lg border border-[#34252B] bg-[#110D10] px-3 py-2 text-sm text-white focus:border-[#B5122B] focus:outline-none"
              >
                <option value="Technology">Technology</option>
                <option value="Business">Business</option>
                <option value="Creative">Creative</option>
                <option value="Teaching">Teaching</option>
                <option value="Healthcare">Healthcare</option>
                <option value="Government Exams">Government Exams</option>
                <option value="Startups">Startups</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#34252B] bg-[#110D10] p-4">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-start gap-2.5">
                <Volume2 className="h-4 w-4 text-[#E11D3F] mt-0.5 shrink-0" />
                <div>
                  <span className="block text-sm font-medium text-white">
                    Spoken Interviewer Voice (Web Speech TTS)
                  </span>
                  <span className="block text-xs text-[#797177]">
                    Reads AI interviewer questions aloud during Demo voice sessions.
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.voiceAudioEnabled}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    voiceAudioEnabled: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[#B5122B]"
              />
            </label>

            <div className="border-t border-[#34252B]/60 pt-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div className="flex items-start gap-2.5">
                  <Database className="h-4 w-4 text-[#B8AEB2] mt-0.5 shrink-0" />
                  <div>
                    <span className="block text-sm font-medium text-white">
                      Include Labeled DEMO DATA Samples
                    </span>
                    <span className="block text-xs text-[#797177]">
                      Display sample interviews (clearly marked DEMO DATA) alongside your real sessions.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.showDemoData}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      showDemoData: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#B5122B]"
                />
              </label>
            </div>
          </div>

          {/* Server Integration Status */}
          <div className="rounded-xl border border-[#34252B] bg-[#110D10] p-4">
            <h3 className="font-display text-xs font-semibold tracking-wider text-[#B8AEB2] mb-3">
              Server Integration Readiness
            </h3>
            {loadingHealth ? (
              <p className="text-xs text-[#797177]">Checking server integrations...</p>
            ) : integrations ? (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#B8AEB2]">Gemini AI Feedback Engine</span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      integrations.gemini.configured ? "text-emerald-400" : "text-amber-400"
                    }`}
                  >
                    {integrations.gemini.configured ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5" />
                    )}
                    {integrations.gemini.label}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#B8AEB2]">Bolna AI Outbound Calls</span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      integrations.bolna.configured ? "text-emerald-400" : "text-amber-400"
                    }`}
                  >
                    {integrations.bolna.configured ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5" />
                    )}
                    {integrations.bolna.configured ? "Configured" : "Demo Fallback Ready"}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#797177]">
                Unable to reach server health check. Local storage mode remains active.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#34252B] bg-transparent px-4 py-2 text-sm font-medium text-[#B8AEB2] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#B5122B] px-5 py-2 text-sm font-medium text-white hover:bg-[#E11D3F]"
            >
              Save Preferences
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
