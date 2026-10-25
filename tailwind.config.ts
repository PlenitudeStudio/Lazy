import type { Config } from "tailwindcss";

/*
 * Charte Lazy Suzy : fond crème, rouge brique, brun foncé.
 * `slate` est redéfini en tons chauds (crème → brun) : toute l'application
 * prend ainsi les couleurs du restaurant sans retoucher chaque écran.
 */
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        white: "#FBF6E4",
        brand: {
          50: "#F7E6DC",
          100: "#F0D3C5",
          200: "#E2B09C",
          300: "#D08A70",
          400: "#BE6650",
          500: "#B4503A",
          600: "#A8402B",
          700: "#8E3524",
          800: "#72291B",
          900: "#561F14",
        },
        slate: {
          50: "#FAF4DD",
          100: "#F2E8C8",
          200: "#E2D3A8",
          300: "#D0BE8E",
          400: "#9C8468",
          500: "#6B4F3F",
          600: "#5A4134",
          700: "#4A3328",
          800: "#3A2218",
          900: "#2B180F",
        },
        ink: "#3A2218",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
