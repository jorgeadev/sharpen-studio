import { translationAtom } from "@/atoms/translations-atom";
import { DEFAULT_TILE_SIZE, tileSizeAtom } from "@/atoms/user-settings-atom";
import { useAtom, useAtomValue } from "jotai";
import React from "react";

export function InputTileSize() {
  const [tileSize, setTileSize] = useAtom(tileSizeAtom);
  const t = useAtomValue(translationAtom);

  return (
    <div>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">
          {t("SETTINGS.CUSTOM_TILE_SIZE.TITLE")}
        </p>
        <p className="text-xs text-base-content/80">
          <br />
          {t("SETTINGS.CUSTOM_TILE_SIZE.DESCRIPTION")}
        </p>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <input
          aria-label={t("SETTINGS.CUSTOM_TILE_SIZE.TITLE")}
          type="number"
          min={0}
          value={tileSize ?? DEFAULT_TILE_SIZE}
          onChange={(e) => {
            const value = parseInt(e.currentTarget.value);
            // Empty or invalid goes back to the default; 0 means automatic.
            setTileSize(Number.isFinite(value) && value >= 0 ? value : DEFAULT_TILE_SIZE);
          }}
          placeholder={String(DEFAULT_TILE_SIZE)}
          className="ss-input [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      </div>
    </div>
  );
}
