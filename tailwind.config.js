// tailwind.config.js
const { hairlineWidth } = require('nativewind/theme');

/** @type {import('tailwindcss').Config} */
module.exports = {
  // Tell Tailwind which files to scan for class names
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
    './hooks/**/*.{js,jsx,ts,tsx}',
  ],

  // NativeWind v4 REQUIRES this preset — this was the missing piece
  presets: [require('nativewind/preset')],

  theme: {
    extend: {
      // ChainFeed design tokens as Tailwind utilities
      colors: {
        brand: {
          DEFAULT: '#C8775A',
          hover:   '#B5644A',
          light:   '#E8B4A0',
          muted:   '#F5DDD4',
          ring:    '#D4967E',
        },
        bg: {
          base:     '#FAF8F5',
          surface:  '#F3EDE6',
          elevated: '#FFFFFF',
          sunken:   '#EDE6DC',
        },
        text: {
          primary:   '#2A1F17',
          secondary: '#7A6459',
          tertiary:  '#B5A89C',
          onBrand:   '#FFFFFF',
        },
        semantic: {
          success: '#4E8A5F',
          warning: '#BF8030',
          danger:  '#B84B43',
        },
      },
      borderWidth: {
        hairline: hairlineWidth(),
      },
    },
  },

  plugins: [],
};