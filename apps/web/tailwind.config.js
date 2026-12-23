/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#070A10',
          900: '#0B0F17',
          850: '#101622',
          800: '#151D2C',
          700: '#1F2A3D',
          600: '#2E3C54',
        },
        signal: {
          amber: '#F59E0B',
          cyan: '#22D3EE',
          emerald: '#34D399',
          crimson: '#F43F5E',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
