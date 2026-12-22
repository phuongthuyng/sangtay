/**
 * Design tokens đồng bộ với Figma (collection "Color" Light/Dark, "Spacing & Radius").
 * Web dùng qua CSS variables (apps/web/src/index.css), mobile dùng trực tiếp object này.
 */
export const colors = {
  light: {
    bgPage: '#f6f7f9', bgSurface: '#ffffff', bgSubtle: '#edeff3', bgMuted: '#dce0e8',
    bgBrand: '#ff5a1f', bgBrandHover: '#e8430a', bgBrandSubtle: '#fff4ed', bgInverse: '#141925',
    bgSuccessSubtle: '#ecfdf3', bgDangerSubtle: '#fef3f2', bgWarningSubtle: '#fffaeb', bgInfoSubtle: '#eff8ff',
    textPrimary: '#141925', textSecondary: '#485165', textTertiary: '#8a94a8', textOnBrand: '#ffffff',
    textBrand: '#e8430a', textPrice: '#d92d20', textLink: '#1570ef', textInverse: '#ffffff',
    textSuccess: '#027a48', textDanger: '#b42318', textWarning: '#b54708',
    borderDefault: '#dce0e8', borderStrong: '#b9c0ce', borderBrand: '#ff5a1f', borderFocus: '#2e90fa',
    success: '#12b76a', danger: '#f04438', warning: '#fdb022', info: '#2e90fa',
  },
  dark: {
    bgPage: '#0b0f17', bgSurface: '#141925', bgSubtle: '#222938', bgMuted: '#343c4e',
    bgBrand: '#ff5a1f', bgBrandHover: '#ff7a38', bgBrandSubtle: '#7a2610', bgInverse: '#ffffff',
    bgSuccessSubtle: '#027a48', bgDangerSubtle: '#b42318', bgWarningSubtle: '#b54708', bgInfoSubtle: '#175cd3',
    textPrimary: '#f6f7f9', textSecondary: '#b9c0ce', textTertiary: '#8a94a8', textOnBrand: '#ffffff',
    textBrand: '#ff7a38', textPrice: '#f04438', textLink: '#2e90fa', textInverse: '#141925',
    textSuccess: '#d1fadf', textDanger: '#fee4e2', textWarning: '#fef0c7',
    borderDefault: '#343c4e', borderStrong: '#485165', borderBrand: '#ff7a38', borderFocus: '#2e90fa',
    success: '#12b76a', danger: '#f04438', warning: '#fdb022', info: '#2e90fa',
  },
} as const;
export type ThemeColors = { [K in keyof typeof colors.light]: string };

export const spacing = { '2xs': 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, '2xl': 24, '3xl': 32, '4xl': 40, '5xl': 48, '6xl': 64 } as const;
export const radius = { xs: 4, sm: 6, md: 10, lg: 14, xl: 20, full: 999 } as const;
/** Màu phụ: vàng "lỗ thẻ giá" trong logo */
export const accent = '#fdb022';
