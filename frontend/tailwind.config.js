/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        champagne: {
          DEFAULT: '#C5A059',
          hover: '#AD8946',
          dark: '#8C6B2D',
          light: '#F5EEDB',
          50: '#FCF9F2',
          100: '#F5EEDB',
          200: '#EADBB7',
          500: '#C5A059',
          600: '#AD8946',
          700: '#8C6B2D',
        },
        charcoal: {
          DEFAULT: '#242424',
          light: '#333333',
          dark: '#1A1A1A',
        },
        ivory: {
          DEFAULT: '#FAF8F3',
          soft: '#F4EFE4',
        },
        beige: {
          border: '#E8DFD0',
        },
        muted: {
          DEFAULT: '#F4EFE4',
          foreground: '#737373',
        },
        emerald: {
          status: '#16835D',
        },
        amber: {
          status: '#D97706',
        },
        crimson: {
          status: '#DC5555',
        },
        info: {
          status: '#3B82F6',
        },
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        heading: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        card: '14px',
        xl: '16px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(36, 36, 36, 0.05), 0 1px 2px rgba(36, 36, 36, 0.03)',
        elevated: '0 12px 32px -8px rgba(36, 36, 36, 0.12)',
      },
    },
  },
  plugins: [],
};
