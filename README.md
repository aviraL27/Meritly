# Meritly

Meritly runs live hackathon pitches. An organizer imports the roster, chooses a shared or theme-specific weighted rubric, and assigns pitch teams and judges to one or more panels. Judges submit private 0â€“10 scorecards. The organizer reviews coverage and ties, exports the score breakdown, and publishes one winner per theme.

## Local development

Requires Node.js 22 and npm.

1. Run `npm ci` and copy `.env.example` to `.env.local`.
2. Set `ORGANIZER_PASSWORD` to an independent random password of at least 16 characters and `SESSION_SECRET` to a random secret of at least 32 characters. Generate either with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
3. Set `DATABASE_URL` to your PostgreSQL connection string. For the optional bundled development server, use `postgres://meritly:<random-db-password>@127.0.0.1:54837/postgres` and run `npm run db:local` in its own terminal.
4. Run `npm run db:migrate`, then `npm run dev`. Open `http://localhost:3000/studio` and sign in with the password from step 2.
5. Set `GROQ_API_KEY` to enable the optional setup draft. The uploaded workbook stays in the browser. Groq receives the event description you explicitly submit.

CSV and Excel imports use a header row. Map team name, theme, panel, members, and HTTPS project URL in the preview. The panel defaults to Panel A and a sheet name can supply the theme. One event uses one round, one panel per team and one winner per theme. Roster order is pitch order within each panel. Public programs show team names, themes and results. Participant details, judge identities and individual scores are private.

## Deployment

The same Next.js app can run on Vercel with Supabase Postgres, or with its API running separately on Render.

- **Vercel only:** Set the production `SITE_URL` to the public HTTPS origin. Set `DATABASE_URL`, `ORGANIZER_PASSWORD`, `SESSION_SECRET` and optionally `GROQ_API_KEY` on Vercel.
- **Vercel and Render:** Deploy the same code as a Node Web Service on Render using `npm ci && npm run build` and `npm start`. Put `DATABASE_URL`, `ORGANIZER_PASSWORD`, `SESSION_SECRET` and optionally `GROQ_API_KEY` on Render. Use the **Vercel public origin** as `SITE_URL` on both services. Put `BACKEND_ORIGIN=https://<your-service>.onrender.com` on Vercel at build time. Keep `BACKEND_ORIGIN` empty on Render. The browser calls the Vercel origin, which forwards API requests to Render.
- Run `npm run db:migrate` against Supabase before publishing the app. Use a Supabase server-side PostgreSQL connection and SSL, with the pooler appropriate for the deployment. Keep the private `meritly` schema out of PostgRESTâ€™s exposed schemas. Do not put service credentials in `NEXT_PUBLIC_*` variables.
- Set `GOOGLE_SITE_VERIFICATION` on the public app to your verification token, then submit `/sitemap.xml` in Search Console. The landing page and public event programs are indexable. Organizer and judge screens carry noindex metadata.

This pilot uses one organizer account for the deployment. Run a venue rehearsal with the final roster, try losing connectivity with a scorecard open, and retain an exported score breakdown. Scorecards save drafts on the phone and require a connection to submit.

## Checks

- `npm test` runs unit tests for scoring, validation, roster parsing, formula escaping and session integrity.
- `npm run build` verifies TypeScript and produces the production build.
- `npx playwright install chromium` installs the browser. `npm run smoke` runs against a temporary local PostgreSQL instance and the production build. To use an installed Chrome, set `CHROME_CHANNEL=chrome`.
- `npm audit` checks the dependency tree.

## Visual references

Meritly uses the background, text color and Source Serif 4 display face sampled from [Contra Labs](https://contralabs.com/), the neutral surfaces of [Cofounder](https://cofounder.co/) and the action blue and Diatype/Arial body stack of [Telli](https://www.telli.com/). Source Serif 4 ships locally through Fontsource. Diatype uses a locally available installation or Arial. The interactive sample uses [Aceternity's Dotted Glow Background](https://ui.aceternity.com/components/dotted-glow-background) and navigation uses the [Skiper40 animated link](https://skiper-ui.com/r/skiper40.json) underline treatment.
