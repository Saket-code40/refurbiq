/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        base: "#131A2A",
        panel: "#1C2538",
        body: "#E8ECF4",
        muted: "#95A0B8",
        accent: "#7CC4FF",
        pos: "#4ADE80",
        warn: "#FBBF24",
        neg: "#F87171",
      },
      fontFamily: {
        heading: ['"Bricolage Grotesque Variable"', "sans-serif"],
        sans: ['"Instrument Sans Variable"', "sans-serif"],
      },
      animation: {
        "fade-up": "fadeUp 0.4s ease-out both",
      },
      keyframes: {
        fadeUp: {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};