# ZaNiheza ID verification: duplicate and commonality checks

Charles clarification (15 Dec 2026): checking an ID "against the database"
means ZaNiheza's own database of submitted IDs, not Rwanda NIDA.

## What runs now (frontend, graceful without SQL)

- ID front and back are SHA-256 hashed in the browser before upload.
  Only the hash is stored (`id_front_hash` / `id_back_hash`) in private
  `host_id_checks` (RLS: owner insert/update, staff read, no public read;
  migration `supabase/migration-2026-12-15-host-account-id.sql`, not run yet).
  Never on `hosts`: approved hosts are public-readable.
  No raw ID number is stored or displayed.
- Image features are extracted in the browser for image files (not PDFs yet):
  dimensions/aspect, perceptual hash (dHash), color histogram and palette,
  brightness/contrast, edge density, and a downscaled grayscale layout grid.
  Stored as `id_features` jsonb with explainable `id_fake_flags`, also in
  private `host_id_checks`. Account information likewise lives in private
  `host_account_info` (owner read/write, staff read), never on `hosts`.
- Admin > ID checks compares each submission against ZaNiheza's own prior
  records: exact hash duplicate, near-duplicate perceptual hash, same profile
  photo hash, same name + phone, and distance from the approved-ID baseline
  (aspect, layout grid, color histogram). Output is a score, confidence,
  baseline size, and plain-language flags.

## Rules

- Human review only. Never auto-reject, never claim an ID is genuine or fake.
- Baseline starts small (3 approved real IDs at time of writing, then future
  approved IDs). Until 10 approved samples, confidence is labeled low.
- Approved IDs become baseline. Rejected and test submissions are excluded
  from the baseline but still checked for exact/near duplicates.
- ID photos stay private and are deleted after the decision, as promised.
  Hashes/features remain only as reuse/commonality signals.

## Limits

- Alignment is approximate: there is no card-corner detection, so the layout
  grid is the whole photo downscaled. Angle, crop, background, and lighting
  move the numbers. A re-photographed same ID will not exact-hash match.
- Same design/template fakes can look "common"; a real ID photographed badly
  can look unusual. That is why flags only prioritize human review.

## Next phase

- Card-corner detection and perspective alignment before feature extraction.
- OCR/MRZ/barcode reading with name/date checks against the profile.
- Face match between ID photo and live selfie.
- Server-side comparison so feature records are never exposed to other
  clients. Private-table RLS is the current boundary; owners can read only
  their own check row, staff read all, public reads none.
