import { type ButtonHTMLAttributes, forwardRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type EdgeTabProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** The side of the screen or panel the tab hangs from. */
  edge: "left" | "right";
  /** Lit while the panel it opens is open. */
  active?: boolean;
  /** A short hint shown on hover, e.g. the shortcut. */
  hint?: string;
  children: ReactNode;
};

/**
 * A slim tab that hangs from a panel edge: the sidebar toggle and the view
 * options drawer. Hairline on three sides, open on the edge it hangs from.
 */
export const EdgeTab = forwardRef<HTMLButtonElement, EdgeTabProps>(function EdgeTab(
  { edge, active, hint, className, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      title={hint}
      className={cn(
        "ss-edge-tab group flex h-14 w-6 items-center justify-center",
        "border-base-content/15 bg-base-100/85 text-base-content/60 border backdrop-blur-md",
        "transition-[color,border-color,background-color,width] duration-200 ease-out",
        "hover:text-secondary hover:border-secondary/50 hover:w-7",
        "focus-visible:text-secondary",
        edge === "left" ? "rounded-r-lg border-l-0" : "rounded-l-lg border-r-0",
        active && "text-secondary border-secondary/40",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
