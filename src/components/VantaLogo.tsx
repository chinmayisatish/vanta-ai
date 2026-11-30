import React from "react";

interface VantaLogoProps {
  size?: "sm" | "md" | "lg";
  showAttribution?: boolean;
}

export const VantaLogo: React.FC<VantaLogoProps> = ({
  size = "md",
  showAttribution = false,
}) => {
  const iconDim = size === "sm" ? 24 : size === "lg" ? 36 : 28;
  const textSize =
    size === "sm"
      ? "text-base"
      : size === "lg"
      ? "text-2xl"
      : "text-lg";

  return (
    <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="vantaWaveGrad" x1="4" y1="6" x2="32" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E11D3F" />
            <stop offset="55%" stopColor="#B5122B" />
            <stop offset="100%" stopColor="#650D20" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="9"
          fill="#160609"
          stroke="#34252B"
          strokeWidth="1.2"
        />
        {/* Outer acoustic wave blades forming an abstract V */}
        <path
          d="M7.5 11.5L15.2 26.5H18L11.2 11.5H7.5Z"
          fill="url(#vantaWaveGrad)"
        />
        <path
          d="M28.5 11.5L20.8 26.5H18L24.8 11.5H28.5Z"
          fill="#E11D3F"
        />
        {/* Inner harmonic pulse bars */}
        <rect x="13.5" y="10" width="2" height="7" rx="1" fill="#E11D3F" opacity="0.85" />
        <rect x="17" y="8" width="2" height="11" rx="1" fill="#FFFFFF" opacity="0.92" />
        <rect x="20.5" y="10" width="2" height="7" rx="1" fill="#E11D3F" opacity="0.85" />
      </svg>

      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-tight text-white ${textSize}`}
        >
          VANTA
        </span>
        {showAttribution && (
          <span className="mt-1 text-[10px] font-medium tracking-[0.18em] text-[#B8AEB2]">
            BY HARD TALK GYM
          </span>
        )}
      </div>
    </div>
  );
};
