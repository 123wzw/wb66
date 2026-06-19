/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'pixel-bg': '#0f172a',
        'pixel-panel': '#1e293b',
        'pixel-border': '#334155',
        'pixel-accent': '#6366f1',
        'pixel-success': '#10b981',
        'pixel-warning': '#f59e0b',
        'pixel-danger': '#ef4444',
      },
      fontFamily: {
        pixel: ['"Press Start 2P"', 'monospace', 'system-ui'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
}
