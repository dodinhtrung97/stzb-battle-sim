/** Vietnamese UI terms that are not engine/general/skill names. */
export const UI_VI: Readonly<Record<string, string>> = Object.freeze({
  main_skill_prefix: 'CP Chính·',
});

export type UiViKey = keyof typeof UI_VI;

export function uiVi(key: UiViKey): string | undefined {
  return UI_VI[key];
}
