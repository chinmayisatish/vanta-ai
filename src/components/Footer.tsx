import React from "react";
import { Link } from "react-router-dom";
import { VantaLogo } from "./VantaLogo";

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-[#34252B] bg-[#09090B]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm space-y-3">
            <VantaLogo size="md" showAttribution />
            <p className="text-sm font-medium text-white">
              Find Your Voice. Own the Interview.
            </p>
            <p className="text-xs leading-relaxed text-[#797177]">
              Voice-first interview rehearsal platform crafted for the Wispr Flow x Bolna AI Hackathon. Transcripts and call triggers remain strictly under your explicit consent.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 text-sm">
            <div className="space-y-2.5">
              <p className="font-display text-xs font-semibold tracking-wider text-[#B8AEB2]">
                Platform
              </p>
              <ul className="space-y-2 text-[#797177]">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/setup" className="hover:text-white transition-colors">
                    Interview Setup
                  </Link>
                </li>
                <li>
                  <Link to="/call" className="hover:text-white transition-colors">
                    Voice Call Studio
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-display text-xs font-semibold tracking-wider text-[#B8AEB2]">
                Analytics
              </p>
              <ul className="space-y-2 text-[#797177]">
                <li>
                  <Link to="/review" className="hover:text-white transition-colors">
                    Interview Reviews
                  </Link>
                </li>
                <li>
                  <Link to="/progress" className="hover:text-white transition-colors">
                    Progress Dashboard
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 col-span-2 sm:col-span-1">
              <p className="font-display text-xs font-semibold tracking-wider text-[#B8AEB2]">
                Privacy & Trust
              </p>
              <p className="text-xs leading-relaxed text-[#797177]">
                Zero automatic callbacks. Zero unconsented transcript storage. Delete saved reviews anytime.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-[#34252B]/70 pt-6 text-xs text-[#797177] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} VANTA by Hard Talk Gym. All rights reserved.</p>
          <p>Built with Bolna AI Voice Workflow, Browser Voice &amp; External Dictation &amp; Gemini Feedback Engine</p>
        </div>
      </div>
    </footer>
  );
};
