import { translationAtom } from "@/atoms/translations-atom";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import { useAtomValue } from "jotai";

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
        size="sm"
        value={selectedTab === 0 ? "upscale" : "settings"}
        onValueChange={(v) => setSelectedTab(v === "upscale" ? 0 : 1)}
        options={[
          { value: "upscale", label: t("APP.TITLE") },
          { value: "settings", label: t("SETTINGS.TITLE") },
        ]}
        highlightClassName="bg-[#e2b269]/15"
      />
    </div>
  );
};

export default Tabs;
