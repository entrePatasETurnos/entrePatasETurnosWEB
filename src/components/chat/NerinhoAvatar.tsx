import { NERINHO } from "@/lib/chat/persona";

/**
 * Nerinho, an original illustration for this project: a round-faced mixed-breed pup with floppy
 * ears and an officer cap with a paw badge. Brand colours only (src/app/globals.css).
 */
export function NerinhoAvatar({ size = 40, decorative = false }: { size?: number; decorative?: boolean }) {
  const a11y = decorative ? { "aria-hidden": true as const } : { role: "img", "aria-label": NERINHO.avatarAlt };
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" {...a11y}>
      <circle cx="32" cy="32" r="32" fill="var(--teal-100)" />
      {/* ears */}
      <path d="M13 26c-5 4-6 15-2 20 3 3 7 0 8-5l2-11z" fill="var(--copper-700)" />
      <path d="M51 26c5 4 6 15 2 20-3 3-7 0-8-5l-2-11z" fill="var(--copper-700)" />
      {/* face */}
      <ellipse cx="32" cy="37" rx="16" ry="15" fill="var(--copper-300)" />
      <ellipse cx="32" cy="44" rx="9" ry="7" fill="var(--cream-50)" />
      {/* eyes */}
      <circle cx="25.5" cy="35" r="2.4" fill="var(--ink-900)" />
      <circle cx="38.5" cy="35" r="2.4" fill="var(--ink-900)" />
      <circle cx="26.3" cy="34.2" r="0.8" fill="var(--white)" />
      <circle cx="39.3" cy="34.2" r="0.8" fill="var(--white)" />
      {/* nose and smile */}
      <ellipse cx="32" cy="41" rx="3.2" ry="2.3" fill="var(--ink-900)" />
      <path d="M28.5 45.5c1.2 1.6 5.8 1.6 7 0" stroke="var(--ink-900)" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <path d="M31 47.2c0 2 2 2 2 0" fill="#e07a7a" />
      {/* officer cap */}
      <path d="M15 24c2-9 9-13 17-13s15 4 17 13z" fill="var(--teal-900)" />
      <rect x="13" y="23" width="38" height="4.5" rx="2.25" fill="var(--teal-950)" />
      <path d="M22 27.5h20c-2 3-18 3-20 0z" fill="var(--teal-950)" />
      {/* paw badge */}
      <circle cx="32" cy="17.5" r="4.6" fill="var(--copper-300)" />
      <circle cx="32" cy="19" r="1.7" fill="var(--teal-900)" />
      <circle cx="29.6" cy="16.4" r="0.85" fill="var(--teal-900)" />
      <circle cx="31.2" cy="15.3" r="0.85" fill="var(--teal-900)" />
      <circle cx="32.8" cy="15.3" r="0.85" fill="var(--teal-900)" />
      <circle cx="34.4" cy="16.4" r="0.85" fill="var(--teal-900)" />
    </svg>
  );
}
