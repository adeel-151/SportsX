/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        sx: {
          canvas: '#F4F7F3',
          soft: '#EAF0EC',
          'surface-soft': '#EAF0EC',
          surface: '#FFFFFF',
          border: '#DFE6E1',
          ink: '#0B1120',
          'primary-deep': '#0B1120',
          muted: '#687580',
          subtle: '#83909B',
          primary: '#A3E635',
          'primary-hover': '#84CC16',
          'primary-text': '#4D7C0F',
          'primary-soft': '#ECFCCB',
          accent: '#A3E635',
          'accent-hover': '#BEF264',
          'accent-soft': '#ECFCCB',
          danger: '#C43D3D',
          success: '#A3E635',
        },
      },
      fontFamily: {
        sans: ['"DM Sans"', '"Segoe UI"', 'sans-serif'],
        display: ['"Manrope"', '"DM Sans"', '"Segoe UI"', 'sans-serif'],
      },
      keyframes: {
        'sx-skeleton': {
          '0%, 100%': { opacity: '0.45' },
          '50%': { opacity: '1' },
        },
        'sx-spin': {
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        'sx-skeleton': 'sx-skeleton 1.5s ease-in-out infinite',
        'sx-spin': 'sx-spin 0.9s linear infinite',
      },
    },
  },
  plugins: [],
}
