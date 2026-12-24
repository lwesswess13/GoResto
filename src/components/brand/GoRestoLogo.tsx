import React from "react";

export interface GoRestoLogoProps {
  variant?: "full" | "icon";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 24, text: "text-lg" },
  md: { icon: 32, text: "text-2xl" },
  lg: { icon: 44, text: "text-3xl" },
} as const;

export function GoRestoLogo({
  variant = "full",
  size = "md",
  className = "",
}: GoRestoLogoProps) {
  const dims = SIZE_MAP[size];

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={dims.icon}
        height={dims.icon}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 text-[#2C4A3E] dark:text-[#4A7C68]"
      >
        {/* Arche extérieure Terracotta */}
        <path
          d="M8 40V22C8 13.1634 15.1634 6 24 6C32.8366 6 40 13.1634 40 22V40"
          stroke="#D94E28"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Arche intérieure Vert Olive */}
        <path
          d="M14 40V23C14 17.4772 18.4772 13 24 13C29.5228 13 34 17.4772 34 23V40"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Chaise gauche Vert Olive */}
        <path
          d="M13.5 27V39M13.5 32.5H17.5V39"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Chaise droite Vert Olive */}
        <path
          d="M34.5 27V39M34.5 32.5H30.5V39"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Table centrale Terracotta */}
        <path
          d="M19.5 28.5H28.5M24 28.5V39M20.5 39H27.5"
          stroke="#D94E28"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {variant === "full" && (
        <span
          className={`font-[family-name:var(--font-serif)] font-bold tracking-tight leading-none text-[#18181B] dark:text-[#FAF8F5] ${dims.text}`}
        >
          GoResto
        </span>
      )}
    </span>
  );
}
