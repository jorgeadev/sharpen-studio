import { useAtomValue } from "jotai";
import { translationAtom } from "@/atoms/translations-atom";

const useTranslation = () => {
  const t = useAtomValue(translationAtom);
  return t;
};

export default useTranslation;
