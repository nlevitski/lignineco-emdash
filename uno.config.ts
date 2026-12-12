import { defineConfig, presetWind3 } from 'unocss'
export default defineConfig({
  presets: [presetWind3({ preflight: false })],
  shortcuts: {
    'cover-photo': 'absolute inset-0 w-full h-full object-cover',
    'plain-control': 'border-0 bg-transparent cursor-pointer text-inherit',
    'focus-ring':
      'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-500',
  },
})
