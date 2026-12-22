// Opt-in switch between the classic UI and the redesigned UI ("v2").
// Stored in a cookie so it can be read on the server (root layout) without a flash.
export const UI_VERSION_COOKIE = "ui_version";
export const UI_VERSION_VALUES = ["classic", "v2"] as const;
export type UiVersion = (typeof UI_VERSION_VALUES)[number];
export const DEFAULT_UI_VERSION: UiVersion = "classic";
