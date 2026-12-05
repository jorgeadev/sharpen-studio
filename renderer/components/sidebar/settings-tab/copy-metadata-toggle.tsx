import React, { useState, useCallback } from "react";
import { translationAtom } from "@/atoms/translations-atom";
import { copyMetadataAtom } from "@/atoms/user-settings-atom";
import { useAtom, useAtomValue } from "jotai";
import { Button, CheckBox, Range, Toggle } from "@/components/sharpen/controls";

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
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium" id="copy-metadata-title">
        {t("SETTINGS.COPY_METADATA.TITLE")}
      </p>
      <p className="text-xs text-base-content/80" id="copy-metadata-description">
        {t("SETTINGS.COPY_METADATA.DESCRIPTION")}
      </p>
      <Toggle label={t("SETTINGS.COPY_METADATA.TITLE")} checked={copyMetadata} onChange={handleToggle} />
      {copyMetadata && !["jpg", "jpeg"].includes(saveImageAs.toLowerCase()) && (
        <p className="text-xs text-warning">
          {t("WARNING.METADATA_FORMAT.DESCRIPTION")}
        </p>
      )}
      
      {showSuggestModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setShowSuggestModal(false)}
          onKeyDown={(e) => e.key === "Escape" && setShowSuggestModal(false)}
          tabIndex={0}
        >
          <div 
            className="w-96 rounded-lg bg-base-100 p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-lg font-semibold">
                {t("SETTINGS.COPY_METADATA.SUGGEST_JPG_TITLE")}
              </h3>
              <Button variant="ghost" size="sm" 
                 
                onClick={() => setShowSuggestModal(false)}
                aria-label={t("APP.DIALOG_BOX.CLOSE")}>
                ×
              </Button>
            </div>
            <p className="mb-4 text-sm text-base-content/80">
              {t("SETTINGS.COPY_METADATA.SUGGEST_JPG_DESCRIPTION")}
            </p>
            <div className="flex justify-end gap-2">
              <Button
                
                onClick={handleChangeToJpg}>
                {t("SETTINGS.COPY_METADATA.CHANGE_TO_JPG")}
              </Button>
              <Button
                
                onClick={handleKeepFormat}>
                {t("SETTINGS.COPY_METADATA.KEEP_CURRENT_FORMAT").replace("{format}", saveImageAs.toUpperCase())}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CopyMetadataToggle;