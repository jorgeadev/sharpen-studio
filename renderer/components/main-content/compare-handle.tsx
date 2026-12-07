/**
 * The before/after divider: a hairline with a slim grip. The comparison view
 * (slider-view) moves it and gives it the slider role and keys.
 */
export function CompareHandle() {
  return (
    <div className="ss-compare-handle group/handle relative flex h-full w-8 cursor-ew-resize flex-col items-center">
      <span className="ss-compare-line w-px flex-1" />
      <span
        className="ss-compare-grip flex h-12 w-6 shrink-0 items-center justify-center gap-[3px] rounded-full"
        aria-hidden
      >
        <svg
          aria-hidden
          width="5"
          height="9"
          viewBox="0 0 5 9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 1 1 4.5 4 8" />
        </svg>
        <svg
          aria-hidden
          width="5"
          height="9"
          viewBox="0 0 5 9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M1 1 4 4.5 1 8" />
        </svg>
      </span>
      <span className="ss-compare-line w-px flex-1" />
    </div>
  );
}
