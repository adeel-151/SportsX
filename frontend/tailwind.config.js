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
          ink: '#101C2B',
          'primary-deep': '#101C2B',
          muted: '#687580',
          subtle: '#83909B',
          primary: '#16877F',
          'primary-hover': '#116B65',
          'primary-soft': '#E4F2F0',
          accent: '#C6F36A',
          'accent-hover': '#D3F785',
          'accent-soft': '#F1FBE0',
          danger: '#C43D3D',
          success: '#16877F',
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
