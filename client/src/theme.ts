import { ThemeDefaults, ThemeHelpers } from "@homecode/ui";

const { colors, getColors, getConfig } = ThemeDefaults;

const defaultColors = getColors();
const defaultConfig = getConfig();

/** ThemeProvider `initialActiveColor` — cyan accent. */
export const ACTIVE_COLOR = "#00bcd4";

const colorsConfig = {
  light: {
    ...ThemeHelpers.colorsConfigToVars({
      ...getColors({
        accent: colors.dark,
        decent: colors.light,
      }),
    }),
  },
  dark: {
    ...ThemeHelpers.colorsConfigToVars({
      ...getColors({
        accent: colors.light,
        decent: colors.dark,
      }),
    }),
  },
};

export function getThemeConfig(theme: "dark" | "light", activeColor: string) {
  return {
    ...defaultConfig,
    ...colorsConfig[theme],
    ...ThemeHelpers.colorsConfigToVars({
      active: {
        color: activeColor,
        // @ts-expect-error ThemeDefaults mods shape
        mods: defaultColors.active.mods,
      },
    }),
  };
}
