import React, { useEffect, useState } from "react";
import { Mic, MicOff } from "lucide-react";

interface SoundwaveVisualizerProps {
  active: boolean;
  speaking?: boolean;
  audioLevel?: number; // 0 to 1
  compact?: boolean;
  muted?: boolean;
}

const BAR_WEIGHTS = [
  0.22, 0.38, 0.55, 0.42, 0.72, 0.92, 0.64, 0.84, 0.48, 0.68, 0.35, 0.52,
  0.86, 0.95, 0.6, 0.76, 0.44, 0.62, 0.32, 0.45,
];

export const SoundwaveVisualizer: React.FC<SoundwaveVisualizerProps> = ({
  active,
  speaking = false,
  audioLevel = 0,
  compact = false,
  muted = false,
}) => {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!active && !speaking) return;
    const interval = window.setInterval(() => {
      setTick((t) => t + 1);
    }, 110);
    return () => window.clearInterval(interval);
  }, [active, speaking]);

  const leftBars = BAR_WEIGHTS.slice(0, compact ? 8 : 10);
  const rightBars = BAR_WEIGHTS.slice(compact ? 10 : 10, compact ? 18 : 20);

  const computeHeight = (base: number, index: number) => {
    if (!active && !speaking) return Math.max(12, Math.round(base * 22));
    const wave = Math.abs(Math.sin((tick * 0.65) + index * 0.75));
    const levelBoost = audioLevel > 0.05 ? Math.min(1, audioLevel * 1.65) : 0.45;
    const dynamic = active || speaking ? base * (0.35 + wave * 0.65) * (0.55 + levelBoost * 0.65) : base * 0.25;
    const maxPx = compact ? 36 : 74;
    return Math.max(8, Math.round(dynamic * maxPx));
  };

  return (
    <div className="relative flex items-center justify-center gap-3 sm:gap-5 select-none">
      {/* Left symmetric waveform */}
      <div
        className="flex items-center justify-end gap-1 sm:gap-1.5"
        aria-hidden="true"
      >
        {leftBars.map((w, idx) => (
          <span
            key={`l-${idx}`}
            style={{ height: `${computeHeight(w, idx)}px` }}
            className={`w-1 sm:w-1.5 rounded-full transition-[height] duration-150 ${
              active || speaking
                ? idx > 5
                  ? "bg-[#E11D3F]"
                  : "bg-[#B5122B]/80"
                : "bg-[#34252B]"
            }`}
          />
        ))}
      </div>

      {/* Central Crimson Voice Orb */}
      <div className="relative flex items-center justify-center">
        {(active || speaking) && (
          <span
            aria-hidden="true"
            className="absolute inset-0 -m-3 rounded-full bg-[#B5122B]/25 blur-xl"
          />
        )}
        <div
          className={`relative flex items-center justify-center rounded-full border transition-all duration-200 ${
            compact ? "h-16 w-16" : "h-24 w-24 sm:h-28 sm:w-28"
          } ${
            active || speaking
              ? "border-[#E11D3F]/80 bg-gradient-to-b from-[#650D20] to-[#160609] shadow-[0_0_35px_rgba(225,29,63,0.35)]"
              : "border-[#34252B] bg-[#181316]"
          }`}
        >
          <div
            className={`flex items-center justify-center rounded-full border border-[#B5122B]/50 bg-[#110D10]/80 ${
              compact ? "h-11 w-11" : "h-16 w-16 sm:h-20 sm:w-20"
            }`}
          >
            {muted ? (
              <MicOff
                className={`${
                  compact ? "h-5 w-5" : "h-7 w-7"
                } text-[#797177]`}
              />
            ) : (
              <Mic
                className={`${
                  compact ? "h-5 w-5" : "h-7 w-7"
                } ${active || speaking ? "text-[#E11D3F]" : "text-[#B8AEB2]"}`}
              />
            )}
          </div>
        </div>
      </div>

      {/* Right symmetric waveform */}
      <div
        className="flex items-center justify-start gap-1 sm:gap-1.5"
        aria-hidden="true"
      >
        {rightBars.map((w, idx) => (
          <span
            key={`r-${idx}`}
            style={{ height: `${computeHeight(w, idx + 10)}px` }}
            className={`w-1 sm:w-1.5 rounded-full transition-[height] duration-150 ${
              active || speaking
                ? idx < 4
                  ? "bg-[#E11D3F]"
                  : "bg-[#B5122B]/80"
                : "bg-[#34252B]"
            }`}
          />
        ))}
      </div>
    </div>
  );
};
