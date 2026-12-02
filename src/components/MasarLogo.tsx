import React from 'react';

interface MasarLogoProps {
  compact?: boolean;
  darkSurface?: boolean;
}

export const MasarLogo: React.FC<MasarLogoProps> = ({ compact = false, darkSurface = false }) => {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={compact ? 30 : 34}
        height={compact ? 30 : 34}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="2"
          y="2"
          width="36"
          height="36"
          rx="10"
          fill={darkSurface ? '#1E293B' : '#0B111E'}
        />
        {/* Outer precision steering arc */}
        <path
          d="M11 26.5C11 19.8 15.1 14.5 20.5 14.5C25.9 14.5 29.5 19.2 29.5 25.5"
          stroke="#F8FAFC"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Amber speed needle / compass vector */}
        <path
          d="M20 26L26.2 15.2"
          stroke="#F59E0B"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* Hub center */}
        <circle cx="20" cy="26" r="2.8" fill="#F59E0B" />
        {/* Horizon precision road line */}
        <path
          d="M13 30.5H27"
          stroke="#64748B"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`font-display font-extrabold tracking-tight ${
          compact ? 'text-lg' : 'text-xl'
        } ${darkSurface ? 'text-white' : 'text-slate-950'}`}
      >
        مِسار
      </span>
    </span>
  );
};
