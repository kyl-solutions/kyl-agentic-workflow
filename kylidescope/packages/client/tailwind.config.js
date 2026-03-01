/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        rack: {
          body: '#0f0f23',
          rail: '#2a2a3a',
          panel: '#1e1e32',
          pcb: '#0a2210',
          screw: '#333',
        },
        signal: {
          data: '#22c55e',
          control: '#f59e0b',
          error: '#ef4444',
          trigger: '#3b82f6',
        },
      },
    },
  },
  plugins: [],
};
