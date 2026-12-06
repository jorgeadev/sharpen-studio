/**
 * Sharpen Studio surfaces: dialogs, popovers, toasts, cards and badges from
 * the Liquid Glass kit, with the app's dark glass, serif titles and amber
 * accent. Like controls.tsx, call sites use these, never the kit directly.
 */
import type { CSSProperties, ReactNode } from "react";
import { X } from "lucide-react";
import { GlassBadge } from "@/components/liquid-glass/glass-badge";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";
import {
  GlassPopover,
  GlassPopoverContent,
  GlassPopoverTrigger,
} from "@/components/liquid-glass/glass-popover";
import { GlassToaster, toast as glassToast } from "@/components/liquid-glass/glass-toast";
import { AMBER } from "./controls";

/* ------------------------------------------------------------------ Dialog */

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Read out when the dialog opens; shown unless `hideTitle`. */
  title: ReactNode;
  description?: ReactNode;
  hideTitle?: boolean;
  /** Widest the pane gets, in rem (the kit's default is 28). */
  maxWidth?: number;
  /** Words for the close button's accessible name, in the page's language. */
  closeLabel: string;
  /** Pane padding off, for edge-to-edge content (the zoomed comparison). */
  bare?: boolean;
  /** Shown above the title (a logo, a step counter). */
  eyebrow?: ReactNode;
  /** Centre the title block (welcome screens). */
  center?: boolean;
  className?: string;
  children?: ReactNode;
};

/**
 * A glass pane over the dimmed page. Escape, a press outside and the corner
 * button close it. Long content scrolls inside (`DialogBody`), never the
 * pane itself: the glass is drawn a little past its edge.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  hideTitle = false,
  maxWidth = 28,
  closeLabel,
  bare = false,
  eyebrow,
  center = false,
  className = "",
  children,
}: DialogProps) {
  return (
    <GlassDialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <GlassDialogContent
        dim={0.55}
        tint={0.86}
        blur={22}
        className={`ss-dialog ${bare ? "ss-dialog-bare" : ""} ${className}`.trim()}
        style={{ width: `min(${maxWidth}rem, calc(100% - 2rem))` } as CSSProperties}
      >
        <button type="button" className="ss-dialog-close" aria-label={closeLabel} onClick={() => onOpenChange(false)}>
          <X aria-hidden />
        </button>
        {hideTitle ? (
          // Named for screen readers only, and out of the layout (no gap above the content).
          <GlassDialogTitle className="sr-only">{title}</GlassDialogTitle>
        ) : (
          <div className={`flex flex-col gap-2 ${center ? "items-center text-center" : ""}`}>
            {eyebrow}
            <GlassDialogTitle className={`ss-dialog-title ${center ? "pr-0!" : ""}`}>{title}</GlassDialogTitle>
            {description && (
              <GlassDialogDescription className={`ss-dialog-description mt-0! ${center ? "max-w-xl" : ""}`}>
                {description}
              </GlassDialogDescription>
            )}
          </div>
        )}
        {children}
      </GlassDialogContent>
    </GlassDialog>
  );
}

/** The part of a dialog that scrolls when it is taller than the window. */
export function DialogBody({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`-mx-2 min-h-0 overflow-y-auto px-2 ${className}`}>{children}</div>;
}

/* ----------------------------------------------------------------- Popover */

/**
 * A small "?" that unfolds into a glass card with help text. Works by click,
 * keyboard and touch, unlike a hover tooltip.
 */
export function HelpPopover({
  label,
  children,
  tone = "help",
}: {
  label: string;
  children: ReactNode;
  /** `warning`: an amber "!" for a caution, instead of "?". */
  tone?: "help" | "warning";
}) {
  return (
    <GlassPopover tempo="quick">
      <GlassPopoverTrigger className={`ss-help ${tone === "warning" ? "ss-help-warning" : ""}`} aria-label={label}>
        {tone === "warning" ? "!" : "?"}
      </GlassPopoverTrigger>
      <GlassPopoverContent className="ss-popover" over="edge" side="bottom" align="start">
        <p className="text-sm leading-relaxed">{children}</p>
      </GlassPopoverContent>
    </GlassPopover>
  );
}

/* ------------------------------------------------------------------- Toast */

type ToastOptions = {
  description?: ReactNode;
  /** A button that does something and closes the toast (Copy error). */
  action?: { label: string; onClick: () => unknown };
  /** A second button that closes the toast (Get help). */
  cancel?: { label: string; onClick: () => unknown };
};

/** Shows a glass toast: `toast(title, { description, action, cancel })`. */
export function toast(title: ReactNode, options: ToastOptions = {}) {
  const { description, action, cancel } = options;
  return glassToast(title, {
    description,
    action: action && { label: action.label, onAction: () => action.onClick() },
    cancel: cancel && { label: cancel.label, onCancel: () => void cancel.onClick() },
  });
}

/** Once, near the root. `labels` are the open list's buttons, in the page's language. */
export function Toaster({ labels, title }: { labels: { less: string; clear: string }; title: string }) {
  return <GlassToaster labels={labels} title={title} aria-label={title} tint={0.88} blur={22} className="ss-toaster" />;
}

/* -------------------------------------------------------------------- Card */

/** A card of dark glass for notices and panels that float over the page. */
export function Card({ children, className = "", ...rest }: { children: ReactNode; className?: string } & Omit<React.HTMLAttributes<HTMLDivElement>, "className" | "children">) {
  return (
    <GlassCard tint={0.82} blur={18} className={`ss-card ${className}`.trim()} {...rest}>
      {children}
    </GlassCard>
  );
}

/* ------------------------------------------------------------------- Badge */

/** A small amber glass drop with its text flowing through it. Text only. */
export function Badge({ children, className = "" }: { children: string; className?: string }) {
  return (
    <GlassBadge className={`ss-glass-badge ${className}`.trim()} dotColor={AMBER} tint={0.55}>
      {children}
    </GlassBadge>
  );
}
