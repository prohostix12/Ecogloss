/** Tokens lifted from the reference site: Inter, #F5F5F3 canvas, #8BC34A accent, #1a1a1a footer. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Inter Variable"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      colors: { canvas: '#F5F5F3', accent: '#8BC34A', 'accent-dark': '#6f9f35', ink: '#1a1a1a' },
      keyframes: {
        'fade-up': { '0%': { opacity: 0, transform: 'translateY(16px)' }, '100%': { opacity: 1, transform: 'none' } },
        'fade-in': { '0%': { opacity: 0 }, '100%': { opacity: 1 } },
        'word-in': { '0%': { opacity: 0, transform: 'translateY(60%) rotate(2deg)', filter: 'blur(6px)' }, '100%': { opacity: 1, transform: 'none', filter: 'blur(0)' } },
        marquee: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-50%)' } },
        rise: { '0%': { transform: 'translateY(0) scale(.8)', opacity: 0 }, '15%': { opacity: 1 }, '100%': { transform: 'translateY(-70vh) scale(1.1)', opacity: 0 } },
        glow: { '0%,100%': { opacity: .55, transform: 'scale(1)' }, '50%': { opacity: .9, transform: 'scale(1.12)' } },
        kenburns: { '0%': { transform: 'scale(1.05)' }, '100%': { transform: 'scale(1.16) translate3d(-1.5%, -1%, 0)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        'scroll-line': { '0%': { transform: 'scaleY(0)', transformOrigin: 'top' }, '50%': { transform: 'scaleY(1)', transformOrigin: 'top' }, '51%': { transform: 'scaleY(1)', transformOrigin: 'bottom' }, '100%': { transform: 'scaleY(0)', transformOrigin: 'bottom' } },
        'slide-in': { '0%': { transform: 'translateX(100%)' }, '100%': { transform: 'none' } },
      },
      animation: {
        'fade-up': 'fade-up .7s ease-out both',
        'fade-in': 'fade-in .5s ease-out both',
        'word-in': 'word-in .9s cubic-bezier(.2,.7,.2,1) both',
        marquee: 'marquee 38s linear infinite',
        rise: 'rise 14s ease-in infinite',
        glow: 'glow 7s ease-in-out infinite',
        kenburns: 'kenburns 26s ease-in-out infinite alternate',
        float: 'float 6s ease-in-out infinite',
        'scroll-line': 'scroll-line 2.2s ease-in-out infinite',
        'slide-in': 'slide-in .4s cubic-bezier(.2,.7,.2,1) both',
      },
    },
  },
  plugins: [],
}
