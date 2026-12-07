import { useSetAtom } from "jotai";
import { logAtom } from "../../atoms/log-atom";

/** Drops emoji and pictographs (and the joiners between them) and squeezes spaces. */
export function plainText(text: string): string {
  return text
    .replace(
      // biome-ignore lint/suspicious/noMisleadingCharacterClass: strips emoji parts one code point at a time, joiners included
      /[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\u{2900}-\u{297F}\u{FE0F}\u{200D}]/gu,
      "",
    )
    .replace(/\s+/g, " ")
    .trim();
}

const useLogger = () => {
  const setLogData = useSetAtom(logAtom);

  const logit = (...args: any) => {
    // Plain text only: engine lines arrive decorated with emoji ("🚨 Error: ...").
    const data = plainText([...args].join(" "));
    console.info(data);
    setLogData((prevLogData) => [...prevLogData, data]);
  };

  return logit;
};

export default useLogger;
