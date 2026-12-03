import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: 'class',
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        'motogp-red': '#cc0000',
        'motogp-dark': '#0f172a',
        'motogp-silver': '#e2e8f0',
        'carbon-black': '#121212',
        'track-gray': '#1a1a1a',
      },
      fontFamily: {
        sans: ['var(--font-inter)'],
        display: ['var(--font-racing)'],
        motogp: ['var(--font-motogp)'],
      },
      backgroundImage: {
        'checkered': "repeating-linear-gradient(45deg, #1a1a1a 25%, transparent 25%, transparent 75%, #1a1a1a 75%, #1a1a1a), repeating-linear-gradient(45deg, #1a1a1a 25%, #0f172a 25%, #0f172a 75%, #1a1a1a 75%, #1a1a1a)",
      },
      skew: {
        '20': '20deg',
      },
      keyframes: {
        'rise': {
          '0%': { transform: 'translateY(100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'fade-up': {
          '0%': { transform: 'translateY(16px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'pop': {
          '0%': { transform: 'scale(0.4)', opacity: '0' },
          '70%': { transform: 'scale(1.15)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        'shine': {
          '0%': { backgroundPosition: '200% center' },
          '100%': { backgroundPosition: '-200% center' },
        },
        'glow': {
          '0%, 100%': { boxShadow: '0 0 30px rgba(251,191,36,0.25)' },
          '50%': { boxShadow: '0 0 60px rgba(251,191,36,0.5)' },
        },
        'flag': {
          '0%': { backgroundPosition: '0 0, 8px 8px' },
          '100%': { backgroundPosition: '16px 0, 24px 8px' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0) rotate(-6deg)' },
          '50%': { transform: 'translateY(-8px) rotate(6deg)' },
        },
      },
      animation: {
        'rise': 'rise 0.9s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-up': 'fade-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pop': 'pop 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) both',
        'shine': 'shine 4s linear infinite',
        'glow': 'glow 2.5s ease-in-out infinite',
        'flag': 'flag 1.2s linear infinite',
        'float': 'float 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
export default config;
