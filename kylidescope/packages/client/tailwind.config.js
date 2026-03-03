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
          body: '#040A08',
          surface: '#061210',
          panel: '#081410',
          rail: '#122A20',
          pcb: '#071210',
          screw: '#1A3D2C',
        },
        signal: {
          data: '#66E0A0',
          control: '#4AE88F',
          error: '#FF6B6B',
          trigger: '#3DFFA0',
        },
      },
    },
  },
  plugins: [],
};
