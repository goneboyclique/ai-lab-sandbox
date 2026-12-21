# ai-lab-sandbox

Task Tracker: a minimal, local-only task list built with Vue, TypeScript and Vite. Tasks are stored in the browser's `localStorage`.

## Scripts

```sh
npm install
npm run dev          # start the dev server
npm run type-check   # vue-tsc
npm run test:unit    # Vitest (jsdom)
npx playwright install chromium
npm run test:e2e     # Playwright against a production build
npm run build        # production build into dist/
```

CI runs type checks, unit tests, the build and the E2E suite on every pull request (`.github/workflows/ci.yml`).
