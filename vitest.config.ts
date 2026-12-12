import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Keep CSS contents (Vitest blanks them by default): ui/theme/colors.test.ts reads them.
    css: true,
  },
})
