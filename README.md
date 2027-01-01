# AI Health App

A mobile-first tracker for recipes, weekly meal planning, and estimated nutrition. Add food by barcode, photo, manual entry, or a saved recipe. The app starts with an empty food log. Recipes, meals, and plans stay in browser storage on the device and origin where you enter them. They do not sync and can be lost if the browser clears site data.

## Run locally

Use Node.js 24. Run `npm ci` and `npm run dev`, then open the URL printed by Vite. Run `npm test` for nutrition normalization checks and `npm run build` for the production bundle. Use `npm run preview` to try the built client and local API routes.

## Deploy on Vercel

Import the GitHub repository into Vercel and use `main` as the production branch. Keep the project root at the repository root and use the Vite preset. The committed configuration builds the web client and exposes the food and estimate routes as server functions.

Barcode lookup via Open Food Facts and manual tracking work without any environment variables. Barcode photos are decoded on the device. Food photos are sent to OpenAI only when you submit the estimate form, and the application stores the reviewed nutrition results rather than the estimate photo.

To enable paid photo estimates, add these **server-side Production environment variables** in the Vercel project, then redeploy:

| Variable | Value |
| --- | --- |
| `OPENAI_API_KEY` | API key from a dedicated OpenAI API project with billing enabled |
| `PHOTO_ACCESS_CODE` | A unique random secret at least 24 characters long. Use the same code in the app when requesting a photo estimate. |
| `OPENAI_VISION_MODEL` | Optional override. Defaults to `gpt-4.1-mini`. |

For local development, copy `.env.example` to `.env.local` and fill in the optional values. Keep secrets in project settings or ignored local env files. Keep them out of commits, chat, and variables prefixed with `VITE_`.

## API operations

- Open Food Facts requests use a project-specific user agent, barcode validation, a timeout, and caching on successful responses. Barcode matches are attributed in the app. See the [Open Food Facts API documentation and terms](https://openfoodfacts.github.io/openfoodfacts-server/api/).
- The photo endpoint requires the private access code, accepts a size-limited JPEG, targets a fixed upstream, and returns validated nutrition fields for user review. It is off unless both required variables are set. The OpenAI request uses `store: false`.
- Keep the photo access code private, configure rate limits on the API routes in Vercel Firewall where available, and set model limits and usage alerts in the OpenAI API project. For sharing with multiple users, replace the shared access code with accounts and enforce per-user quotas before enabling paid calls.
- Vercel hosts the app and its APIs. Supabase is optional for a later version that needs accounts and syncing. Use Row Level Security for user-owned data when adding it.
