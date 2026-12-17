/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: "#0c0d10",
          panel: "#14161b",
          card: "#1c1f26",
          border: "#282c37",
          accent: "#6366f1",
        },
      },
    },
  },
  plugins: [],
};
