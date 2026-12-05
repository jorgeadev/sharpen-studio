/**
 * The before/after divider: a hairline with a slim grip. Drawn here instead
 * of react-compare-slider's default circle; the slider still moves it and
 * handles the keyboard.
 */
export function CompareHandle() {
  return (
    <div className="ss-compare-handle group/handle relative flex h-full w-8 cursor-ew-resize flex-col items-center">
      <span className="ss-compare-line w-px flex-1" />
      <span
        className="ss-compare-grip flex h-12 w-6 shrink-0 items-center justify-center gap-[3px] rounded-full"
        aria-hidden
      >
        <svg width="5" height="9" viewBox="0 0 5 9" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 1 1 4.5 4 8" />
        </svg>
        <svg width="5" height="9" viewBox="0 0 5 9" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M1 1 4 4.5 1 8" />
        </svg>
      </span>
      <span className="ss-compare-line w-px flex-1" />
    </div>
  );
}
