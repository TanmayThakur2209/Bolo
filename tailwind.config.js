/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bolo: {
          saffron: '#D95D1E',
          saffronDark: '#B8460E',
          saffronLight: '#FFF0E6',
          forest: '#15803D',
          forestLight: '#DCFCE7',
          cream: '#FFFBF5',
          sand: '#F5EFE6',
          ink: '#1C1917',
          muted: '#57534E',
          gold: '#D97706',
        },
      },
      fontFamily: {
        sans: [
          'Noto Sans',
          'Noto Sans Devanagari',
          'Noto Sans Bengali',
          'Noto Sans Tamil',
          'Noto Sans Telugu',
          'Noto Sans Gujarati',
          'Noto Sans Kannada',
          'Noto Sans Malayalam',
          'Noto Sans Gurmukhi',
          'Noto Sans Oriya',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
