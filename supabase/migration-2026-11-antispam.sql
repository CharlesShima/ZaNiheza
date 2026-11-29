-- ZaNiheza: stop inquiry spam. Run once in Supabase > SQL Editor (safe to run again).
-- After this, inquiries can only arrive through the website's checked form (the submit-inquiry function),
-- never straight from the internet into the database.

-- 1. Close the open door: the public can no longer insert inquiries directly
drop policy if exists "anyone can send inquiry" on inquiries;

-- 2. Sanity rules for new inquiries (old rows are left alone)
alter table inquiries drop constraint if exists inquiries_travelers_sane;
alter table inquiries add constraint inquiries_travelers_sane check (travelers between 1 and 60) not valid;
alter table inquiries drop constraint if exists inquiries_date_sane;
alter table inquiries add constraint inquiries_date_sane check (travel_date is null or travel_date >= date '2025-01-01') not valid;
alter table inquiries drop constraint if exists inquiries_name_sane;
alter table inquiries add constraint inquiries_name_sane check (char_length(full_name) between 2 and 80) not valid;
