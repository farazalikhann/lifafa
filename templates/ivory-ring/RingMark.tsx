import type { ReactElement } from "react";

/** A gold ring with one diamond, seen from the front: the handle a guest slides. */
export default function RingMark({ className }: { className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 64 76" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="ir-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F4E0AE" />
          <stop offset="0.35" stopColor="#C79A4B" />
          <stop offset="0.6" stopColor="#F0D79C" />
          <stop offset="1" stopColor="#8E6A28" />
        </linearGradient>
        <linearGradient id="ir-stone" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.55" stopColor="#E7EEF2" />
          <stop offset="1" stopColor="#C5D2DA" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="47" r="24" fill="none" stroke="#6E5220" strokeWidth="5.6" opacity="0.35" />
      <circle cx="32" cy="46.4" r="24" fill="none" stroke="url(#ir-gold)" strokeWidth="4.6" />
      <path d="M25 24 L28 17 M39 24 L36 17" stroke="#A67C34" strokeWidth="2" strokeLinecap="round" />
      <g stroke="#A9B8C1" strokeWidth="0.7" strokeLinejoin="round">
        <path d="M21 9 L26 3 H38 L43 9 L32 22 Z" fill="url(#ir-stone)" />
        <path d="M21 9 H43 M26 3 L28.5 9 L32 22 L35.5 9 L38 3 M28.5 9 L32 3 L35.5 9" fill="none" />
      </g>
    </svg>
  );
}
