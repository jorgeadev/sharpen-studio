import React, { useState, useCallback } from "react";
import { translationAtom } from "@/atoms/translations-atom";
import { copyMetadataAtom } from "@/atoms/user-settings-atom";
import { useAtom, useAtomValue } from "jotai";
import { Button, CheckBox, Range, Toggle } from "@/components/sharpen/controls";
import { SettingRow } from "./setting-row";
import { Dialog } from "@/components/sharpen/glass";

type CopyMetadataToggleProps = {
  saveImageAs: string;
  setExportType: (type: string) => void;
};

const CopyMetadataToggle = ({ saveImageAs, setExportType }: CopyMetadataToggleProps) => {
  const [copyMetadata, setCopyMetadata] = useAtom(copyMetadataAtom);
  const t = useAtomValue(translationAtom);
  const [showSuggestModal, setShowSuggestModal] = useState(false);
  
  const handleToggle = useCallback(() => {
    if (!copyMetadata && !["jpg", "jpeg"].includes(saveImageAs.toLowerCase()) && setExportType) {
      setShowSuggestModal(true);
    } else {
      setCopyMetadata(!copyMetadata);
      localStorage.setItem("copyMetadata", (!copyMetadata).toString());
    }
  }, [copyMetadata, saveImageAs, setExportType, setCopyMetadata]);

  const handleChangeToJpg = useCallback(() => {
    setShowSuggestModal(false);
    setCopyMetadata(true);
    localStorage.setItem("copyMetadata", true.toString());
    setExportType("jpg");
  }, [setCopyMetadata, setExportType]);

  const handleKeepFormat = useCallback(() => {
    setShowSuggestModal(false);
    setCopyMetadata(true);
    localStorage.setItem("copyMetadata", true.toString());
  }, [setCopyMetadata]);

  return (
    <>
      <SettingRow
        title={t("SETTINGS.COPY_METADATA.TITLE")}
        description={t("SETTINGS.COPY_METADATA.DESCRIPTION")}
        control={<Toggle label={t("SETTINGS.COPY_METADATA.TITLE")} checked={copyMetadata} onChange={handleToggle} />}
      >
        {copyMetadata && !["jpg", "jpeg"].includes(saveImageAs.toLowerCase()) && (
          <p className="ss-row-note">{t("WARNING.METADATA_FORMAT.DESCRIPTION")}</p>
        )}
      </SettingRow>
      <Dialog
        open={showSuggestModal}
        onOpenChange={setShowSuggestModal}
        title={t("SETTINGS.COPY_METADATA.SUGGEST_JPG_TITLE")}
        description={t("SETTINGS.COPY_METADATA.SUGGEST_JPG_DESCRIPTION")}
        closeLabel={t("APP.DIALOG_BOX.CLOSE")}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={handleKeepFormat}>
            {t("SETTINGS.COPY_METADATA.KEEP_CURRENT_FORMAT").replace("{format}", saveImageAs.toUpperCase())}
          </Button>
          <Button variant="primary" onClick={handleChangeToJpg}>
            {t("SETTINGS.COPY_METADATA.CHANGE_TO_JPG")}
          </Button>
        </div>
      </Dialog>
    </>
  );
};

export default CopyMetadataToggle;