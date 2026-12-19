import type { ReactElement } from "react";

/** The groom reaching up to the rope and the bride beside him, drawn in code. Decoration only. */
export default function CouplePicture(): ReactElement {
  return (
    <svg viewBox="0 0 280 155" aria-hidden="true" className="h-auto w-full">
      <g transform="translate(55, 18)">
        <path d="M48,54 L76,54 L84,114 L42,114 Z" fill="#F5DFC1" stroke="#B68738" strokeWidth="1.2" />
        <path d="M48,54 L66,85 L44,108 L38,76 Z" fill="#A81C24" />
        <rect x="48" y="114" width="10" height="22" rx="4" fill="#EAD0AC" />
        <rect x="64" y="114" width="10" height="22" rx="4" fill="#EAD0AC" />
        <ellipse cx="51" cy="137" rx="8" ry="3.5" fill="#A81C24" />
        <ellipse cx="71" cy="137" rx="8" ry="3.5" fill="#A81C24" />
        <path d="M72,56 L86,20 L93,23 L78,64 Z" fill="#F5DFC1" stroke="#B68738" />
        <circle cx="89" cy="18" r="4.5" fill="#E6B38A" />
        <circle cx="62" cy="36" r="13" fill="#E8B790" />
        <path d="M48,31 C48,16 76,16 76,31 Z" fill="#E8A598" />
        <path d="M56,18 L60,8 L65,18 Z" fill="#D4AF37" />
        <path d="M59,40 Q63,44 67,40" fill="none" stroke="#5A3324" strokeWidth="1.5" strokeLinecap="round" />
      </g>
      <g transform="translate(152, 24)">
        <path d="M36,56 L58,56 L76,128 L18,128 Z" fill="#C84B52" stroke="#D4AF37" strokeWidth="1.2" />
        <path d="M23,115 L71,115" stroke="#F3DC99" strokeWidth="2" strokeDasharray="3 2" />
        <path d="M35,38 L59,38 L58,56 L36,56 Z" fill="#A81C24" />
        <path d="M34,22 C22,42 18,84 22,124 L36,56 Z" fill="#E68A8E" opacity="0.85" />
        <path d="M58,22 C70,42 74,84 70,124 L58,56 Z" fill="#E68A8E" opacity="0.85" />
        <circle cx="47" cy="26" r="12" fill="#ECC09C" />
        <path d="M35,24 C35,12 59,12 59,24 C54,17 40,17 35,24 Z" fill="#2C1A16" />
        <circle cx="47" cy="18" r="2" fill="#D4AF37" />
        <path d="M44,30 Q47,33 50,30" fill="none" stroke="#5A3324" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    </svg>
  );
}
