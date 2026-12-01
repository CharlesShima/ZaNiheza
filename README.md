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

### 4. Stripe payments
1. dashboard.stripe.com (start in **Test mode**). Developers > API keys: copy the **Secret key** (`sk_test_…`).
2. Developers > Webhooks > Add endpoint: `https://zaniheza.com/.netlify/functions/stripe-webhook`
   Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`. Copy the **Signing secret** (`whsec_…`).
3. Netlify > Project configuration > Environment variables, add:

| Key | Value | Secret? |
|---|---|---|
| `STRIPE_SECRET_KEY` | sk_test_… (later sk_live_…) | Yes |
| `STRIPE_WEBHOOK_SECRET` | whsec_… | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > Project Settings > API Keys > service_role (Legacy tab) | Yes |
| `VITE_STRIPE_ENABLED` | `true` | No |
| `SITE_URL` | `https://zaniheza.com` | No |

Keep your existing `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL`, `VITE_WEB3FORMS_KEY`.
4. Deploys > Trigger deploy > Clear cache and deploy site.
5. Test: Admin > Trips > set a price on a Trip > open it on the site > Book instantly > pay with card `4242 4242 4242 4242`, any future date, any CVC. Check Admin > Bookings shows “paid” and the seats went up.
6. When happy, switch Stripe to Live mode and replace the two Stripe values with live ones (and create the webhook again in Live mode).

Prices are per person in the Trip’s currency. RWF works too (Stripe treats it as a whole-number currency; the code handles that).

### 5. Fill in content (Admin)
- Website settings & text: paste the WhatsApp Community invite link (it appears once, in Community First). Edit any page text.
- Trips: confirm hosts and prices as they’re agreed. Add the chat link per Trip under “Trip chat links”.
- Hosts: vet applications (15-minute call/coffee), then set status to approved.
- Stories: after each pilot, add real photos, video link and quotes, then set status to published.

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
