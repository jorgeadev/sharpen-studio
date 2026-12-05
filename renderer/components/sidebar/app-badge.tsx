import SharpenLogo from "../icons/sharpen-logo";
import useTranslation from "../hooks/use-translation";

// Shown in the corner when the sidebar is hidden.
const AppBadge = () => {
  const t = useTranslation();

  return (
    <div className="bg-base-300 text-base-content border-base-content/10 fixed top-2 right-2 z-50 flex items-center justify-center gap-2 rounded-[7px] border px-2 py-1 font-medium">
      <SharpenLogo className="w-5" />
      {t("TITLE")}
    </div>
  );
};

export default AppBadge;
