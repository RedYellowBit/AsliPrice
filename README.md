# AsliPrice

Compare two immediate discounts on the same purchase. Sarvam Document AI reads the screenshots, Sarvam 105B extracts terms, and Saaras v4 handles optional voice input in English, Hindi and Telugu. Review the OCR and correct any missing terms before comparing. Enter a single fixed extra fee per offer. Deferred cashback and tiered deals need separate review.

## Local setup

Use Node.js 26 and run `npm ci`. Copy `.env.example` to `.env` if needed and set SARVAM_API_KEY. Keep it server-side.

- Run `npm run dev` and open http://127.0.0.1:5173.
- For production run `npm run build` then `npm start`. Set HOST and PORT for your platform. Microphone access requires localhost or HTTPS.
- Run `npm test` for offline calculation checks. With the server running and Chrome installed, `node smoke.mjs` runs a mobile-width comparison using two synthetic screenshots and real paid Sarvam requests.

Amounts are rounded to paise. Caps apply before fees. The comparison excludes ineligible offers and recommends skipping both if neither beats the original price.

Crop private details before uploading. Sarvam receives the inputs. Parsed results are cached in memory for 15 minutes by screenshot hash. The server accepts 20 API requests per minute and 100 uncached uploads per 24 hours per process. Restarts reset these counters. They are not a hard account spending limit.
