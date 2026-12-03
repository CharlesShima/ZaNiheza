# ZaNiheza: Africa’s Friendliest Travel Community

React (Vite) website + Supabase (database, logins, photos) + Netlify (hosting and Stripe payment functions).

## What changed in this update
- New landing page in this order: Hero, The Idea, Community First, How it works, Join, Host a Trip, Stories, Our First Trips, FAQ.
- One top header everywhere: Trips, Hosts, Community, Join, Admin (all visible on phones).
- Members sign in with Google (or an email link), fill an 8-question profile and see “Matched for you” Trips (rule-based: towns, dates, interests, languages).
- Hosts apply, get vetted in Admin, then add Trips. Trips stay “Pending review” until ZaNiheza approves them and sets the price.
- Book instantly with Stripe Checkout. Seats update automatically after payment. Paid travelers get the Trip chat link.
- Reviews only from travelers who paid and went. Stories have their own pages. “Reels” is renamed Stories everywhere.
- Admin = CMS: Trips, Bookings, Hosts, Trip chat links, Stories, Reviews, FAQ, Website settings & page text. The private Umwimerere tools (packages, hotels…) are kept under “Private”.
- Honesty rules built in: no invented hosts, prices, reviews, members or photos. Empty states say so plainly.

## Go live: step by step

### 1. Update the code on GitHub
Replace the contents of your `zaniheza` folder with this one (GitHub Desktop is easiest: copy the files over, then “Commit” and “Push”).
Hidden items to include: `public/_redirects`, `netlify/` folder.

### 2. Update the database (Supabase)
1. Supabase > SQL Editor > New query: paste all of `supabase/migration-2026-11-community.sql` and Run. Then do the same with `supabase/migration-2026-11-dashboards.sql`. (Your old `schema.sql` is already done; don’t run it again.)
2. Authentication > Sign In / Providers: turn **ON** “Allow new users to sign up” (travelers need it now).
3. Authentication > URL Configuration: Site URL `https://zaniheza.com`; add `https://zaniheza.com/**` to Redirect URLs.

### 3. Google sign-in (15 minutes)
1. console.cloud.google.com > create a project “ZaNiheza” > APIs & Services > OAuth consent screen: External, app name ZaNiheza, your email, publish.
2. Credentials > Create credentials > OAuth client ID > Web application.
   Authorised redirect URI: `https://fjcrksjuxwdeseeztbac.supabase.co/auth/v1/callback`
3. Copy the Client ID and Client secret into Supabase > Authentication > Sign In / Providers > Google > Enable > Save.

### 3b. Show zaniheza.com on the Google screen (free)
In Netlify add `VITE_GOOGLE_CLIENT_ID` = your Google Client ID (not secret), and in Supabase > Google provider paste the same ID into "Client IDs". Redeploy.

### 4. Bookings and payments
Online payment comes later (Urubuto Pay, Stripe or both). Until then, paid Trips, paid events and Book-me time show **Request to book**:
1. The request appears in Admin > Bookings with status `requested`.
2. Confirm it with the traveler and collect payment (for example mobile money).
3. Set the status to `paid`. That takes the seats, records a manual payment and opens the Trip chat link.
Free events need nothing: travelers tap “I’m in” and show as `going`.

Netlify keys still needed: `SUPABASE_SERVICE_ROLE_KEY` (secret) and `SITE_URL` = `https://zaniheza.com`. The old `STRIPE_*` and `VITE_STRIPE_ENABLED` keys are no longer used and can be deleted.

### 5. Fill in content (Admin)
- Website settings & text: paste the WhatsApp Community invite link (it appears once, in Community First). Edit any page text.
- Trips: confirm hosts and prices as they’re agreed. Add the chat link per Trip under “Trip chat links”.
- Hosts: vet applications (15-minute call/coffee), then set status to approved.
- Events: approve public events from hosts. Link-only events from verified hosts are live straight away; set one to cancelled to switch it off.
- Book-me rates: approve each host's hourly, half-day and full-day prices.
- Feed posts: hide anything that breaks the community rules.

## Accounts update (log in, two dashboards, host pages with names)
Run in Supabase > SQL Editor, in this order (each is safe to run again):
1. `supabase/migration-2026-11-dashboards.sql` (if not run yet)
2. `supabase/migration-2026-11-accounts.sql`: host page addresses (zaniheza.com/hosts/firstname-lastname), "from" fields, 5-step vetting
3. `supabase/migration-2026-11-locations.sql`: province, district and area (e.g. Kinigi, Musanze) and the host waitlist
4. `supabase/migration-2026-11-social.sql`: follows, traveler pages (zaniheza.com/travelers/name), categories, “Going on”
5. `supabase/migration-2026-11-ai.sql` (if not run yet)
6. `supabase/migration-2026-11-antispam.sql`: only AFTER the new code is deployed
Admin: People > Travelers, Hosts (tick the 5 vetting steps, then approve), Team (staff only; add by email).

## AI matching (Claude)
1. Supabase > SQL Editor: run `supabase/migration-2026-11-ai.sql`.
2. console.anthropic.com > API keys > create a key. Add billing credit.
3. Netlify > Environment variables: `ANTHROPIC_API_KEY` = your key (mark as secret). Optional: `ANTHROPIC_MODEL` to change the model (default `claude-haiku-5-5`).
4. Redeploy. When a traveler saves their profile, Claude matches them with upcoming Trips and approved hosts and explains why. Results show with a ✦ AI match badge in their dashboard. Without a key, the site quietly uses the rule-based matching.
Privacy: only first names, towns, languages, interests, dates and host formats are sent. Never emails, phones or payments.

## Preview
`npm run build:demo` makes `dist-demo/index.html`: one file with sample data (no fake prices or hosts) to click through as visitor, traveler or admin.

## Notes
- The Kigali video in Community (`public/media/kigali-sunday.mp4`) came from a social post: confirm you have permission before launch, or delete the file and the `<KigaliVideo />` lines.
- Old addresses (/experiences, /packages, /reels) redirect to the new pages.
