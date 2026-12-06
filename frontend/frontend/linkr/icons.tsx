import type { SVGProps } from "react";

/** Scattered digital fragments: Linkr's mark for self-destruction. */
export function FragmentsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <rect x="2" y="9" width="5" height="5" rx="0.6" />
      <rect x="8.5" y="3" width="4.5" height="4.5" rx="0.6" />
      <rect x="8.5" y="15.5" width="5" height="5" rx="0.6" />
      <rect x="9.5" y="9.5" width="3.5" height="3.5" rx="0.5" opacity="0.75" />
      <rect x="15.5" y="6.5" width="3.5" height="3.5" rx="0.5" />
      <rect x="15" y="12.5" width="3" height="3" rx="0.5" opacity="0.8" />
      <rect x="20" y="2.5" width="2.5" height="2.5" rx="0.4" opacity="0.7" />
      <rect x="19.5" y="17" width="2.5" height="2.5" rx="0.4" opacity="0.6" />
      <rect x="3" y="3.5" width="2.5" height="2.5" rx="0.4" opacity="0.6" />
      <rect x="3.5" y="17.5" width="2.5" height="2.5" rx="0.4" opacity="0.5" />
    </svg>
  );
}

export function LinkrMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}
