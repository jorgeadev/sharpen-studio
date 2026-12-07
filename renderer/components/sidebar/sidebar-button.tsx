import type React from "react";
import { useEffect } from "react";
import { EdgeTab } from "@/components/sharpen/edge-tab";
import { IconSidePanel } from "@/components/sharpen/icons";
import { cn } from "@/lib/utils";
import useTranslation from "../hooks/use-translation";

/** Ctrl+B (⌘B on a Mac) shows or hides the sidebar, as in most editors. */
export function useSidebarShortcut(setShowSidebar: React.Dispatch<React.SetStateAction<boolean>>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
        const field = (e.target as HTMLElement | null)?.closest("input, textarea, [contenteditable=true]");
        if (field) return;
        e.preventDefault();
        setShowSidebar((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setShowSidebar]);
}

/** The tab that shows or hides the sidebar; it hangs from the sidebar's edge. */
const SidebarToggleButton = ({
  showSidebar,
  setShowSidebar,
  className,
}: {
  showSidebar: boolean;
  setShowSidebar: React.Dispatch<React.SetStateAction<boolean>>;
  className?: string;
}) => {
  const t = useTranslation();
  const label = showSidebar ? t("APP.SIDEBAR.HIDE") : t("APP.SIDEBAR.SHOW");
  return (
    <EdgeTab
      edge="left"
      className={cn("absolute top-1/2 z-50 -translate-y-1/2", className)}
      onClick={() => setShowSidebar((prev) => !prev)}
      aria-label={label}
      aria-expanded={showSidebar}
      hint={`${label} (Ctrl+B)`}
    >
      <IconSidePanel open={showSidebar} />
    </EdgeTab>
  );
};

export default SidebarToggleButton;
