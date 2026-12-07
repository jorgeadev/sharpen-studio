import { atom } from "jotai";

/** The sidebar's tab: 0 Upscale, 1 Settings. Settings also fills the main area. */
export const sidebarTabAtom = atom<0 | 1>(0);

/** The settings section in view (scroll position), shown in the sidebar's list. */
export const settingsSectionAtom = atom<string>("general");
