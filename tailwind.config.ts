import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "media",
  theme: {
    extend: {
      colors: { ring: "rgb(163 163 163)" },
      keyframes: { "overlay-in": { from: { opacity: "0" }, to: { opacity: "1" } } },
      animation: { "overlay-in": "overlay-in 150ms ease-out" },
    },
  },
  plugins: [],
};
export default config;
