import useTranslation from "../hooks/use-translation";
import SharpenLogo from "../icons/sharpen-logo";
import { Card } from "../sharpen/glass";

// Shown in the corner when the sidebar is hidden.
const AppBadge = () => {
  const t = useTranslation();

  return (
    <Card className="fixed top-3 right-3 z-50 flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium">
      <SharpenLogo className="w-5" />
      {t("TITLE")}
    </Card>
  );
};

export default AppBadge;
