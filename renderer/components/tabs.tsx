import { useAtomValue } from "jotai";
import { translationAtom } from "@/atoms/translations-atom";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";

type TabsProps = {
  selectedTab: number;
  setSelectedTab: (tab: number) => void;
};

const Tabs = ({ selectedTab, setSelectedTab }: TabsProps) => {
  const t = useAtomValue(translationAtom);

  return (
    <div className="ss-tabs mx-auto mb-2 flex justify-center">
      <GlassTabs
        aria-label={t("TITLE")}
        value={selectedTab === 0 ? "upscale" : "settings"}
        onValueChange={(v) => setSelectedTab(v === "upscale" ? 0 : 1)}
        options={[
          { value: "upscale", label: t("APP.TITLE") },
          { value: "settings", label: t("SETTINGS.TITLE") },
        ]}
      />
    </div>
  );
};

export default Tabs;
