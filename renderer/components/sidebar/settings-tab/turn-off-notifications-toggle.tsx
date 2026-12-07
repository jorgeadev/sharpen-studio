import { useAtom, useAtomValue } from "jotai";
import { translationAtom } from "@/atoms/translations-atom";
import { turnOffNotificationsAtom } from "@/atoms/user-settings-atom";
import { Toggle } from "@/components/sharpen/controls";
import { SettingRow } from "./setting-row";

const TurnOffNotificationsToggle = () => {
  const [turnOffNotifications, setTurnOffNotifications] = useAtom(turnOffNotificationsAtom);
  const t = useAtomValue(translationAtom);

  return (
    <SettingRow
      title={t("SETTINGS.TURN_OFF_NOTIFICATIONS.TITLE")}
      description={t("SETTINGS.TURN_OFF_NOTIFICATIONS.DESCRIPTION")}
      control={
        <Toggle
          label={t("SETTINGS.TURN_OFF_NOTIFICATIONS.TITLE")}
          checked={turnOffNotifications}
          onChange={() => setTurnOffNotifications(!turnOffNotifications)}
        />
      }
    />
  );
};

export default TurnOffNotificationsToggle;
