module.exports = {
  content: [
    "./front-end/**/*.{html,js}",
    "./front-end/*.{html,js}"
  ],
  theme: {
    extend: {
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      boxShadow: {
        'glow': '0 0 10px rgba(59, 130, 246, 0.5)',
      }
    },
  },
  plugins: [],
}
