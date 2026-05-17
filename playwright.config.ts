import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright config para Med-Briefing.
 *
 * Foco: validar pipeline de gravação de áudio (upload streaming + finalize OGG).
 * Os testes E2E rodam contra dev server local. Use playwright launch args
 * para mockar getUserMedia com um arquivo de áudio fake.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 120_000,

  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'on-first-retry',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Permissões: microfone autorizado por default
    permissions: ['microphone'],
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Flags para mockar getUserMedia com áudio fake (sem hardware real)
        launchOptions: {
          args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            // Áudio fake: gera sinal senoidal 440Hz por default
            // Substitua por arquivo real com --use-file-for-fake-audio-capture=<path>.wav
            '--autoplay-policy=no-user-gesture-required',
          ],
        },
      },
    },
  ],

  webServer: process.env.E2E_NO_SERVER
    ? undefined
    : {
        command: 'pnpm dev',
        url: 'http://localhost:5173',
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
      },
});
