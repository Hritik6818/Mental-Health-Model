/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17241F",
        mist: "#F4F7F5",
        sage: {
          50: "#F1F6F3",
          100: "#DCEAE3",
          400: "#5C9382",
          600: "#2F6F5E",
          700: "#24594B",
          900: "#123028",
        },
        amber: {
          400: "#EEB35C",
          500: "#E8A33D",
          600: "#C97E1F",
        },
        clay: {
          400: "#CE7E6E",
          500: "#C1584B",
          600: "#A8402F",
        },
        muted: "#7C8F87",
        line: "#E1E8E3",
      },
      fontFamily: {
        display: ["Fraunces", "serif"],
        body: ["Inter", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(23,36,31,0.04), 0 8px 24px -8px rgba(23,36,31,0.08)",
        lift: "0 20px 45px -20px rgba(18,48,40,0.35)",
      },
      keyframes: {
        "count-pulse": {
          "0%": { transform: "scale(0.96)", opacity: "0.6" },
          "60%": { transform: "scale(1.02)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "count-pulse": "count-pulse 0.5s ease-out",
        "fade-up": "fade-up 0.4s ease-out",
      },
    },
  },
  plugins: [],
};
