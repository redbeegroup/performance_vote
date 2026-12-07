import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', '"Noto Sans Myanmar"', 'Pyidaungsu', 'sans-serif'],
      },
      colors: {
        stage: { 950: '#0a0f1f', 900: '#101833', 800: '#182247', 700: '#243063' },
        gold: { 300: '#f6d98a', 400: '#efc35a', 500: '#e0a92e', 600: '#b98516' },
      },
    },
  },
  plugins: [],
} satisfies Config;
