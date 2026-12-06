import { translationAtom } from "@/atoms/translations-atom";
import { useAtomValue } from "jotai";
import { Badge, Card } from "@/components/sharpen/glass";

function InstructionsCard({ version, batchMode }) {
  const t = useAtomValue(translationAtom);

  return (
    <Card className="flex flex-col items-center gap-4 px-10 py-8">
      <p className="ss-title text-[20px]!">
        {batchMode
          ? t("APP.RIGHT_PANE_INFO.SELECT_FOLDER")
          : t("APP.RIGHT_PANE_INFO.SELECT_IMAGE")}
      </p>
      {batchMode ? (
        <p className="text-base-content/80 w-full text-center md:w-96">
          {t("APP.RIGHT_PANE_INFO.SELECT_FOLDER_DESCRIPTION")}
        </p>
      ) : (
        <div className="text-base-content/70 flex flex-col gap-1 text-center text-sm">
          <p>{t("APP.RIGHT_PANE_INFO.SELECT_IMAGES_DESCRIPTION")}</p>
          <p>{t("APP.RIGHT_PANE_INFO.PASTE_IMAGE_DESCRIPTION")}</p>
        </div>
      )}
      <Badge>{`${t("TITLE")} v${version}`}</Badge>
    </Card>
  );
}

export default InstructionsCard;
