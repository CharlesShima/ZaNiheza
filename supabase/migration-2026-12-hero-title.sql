-- Swap the live homepage H1 + subhead to the product-first wording (2026-12-07 decision,
-- applied 2026-12-09; subhead added 2026-12-10). The hero reads site_settings at runtime: no deploy needed.
-- Also rewords the "Where are you launching?" FAQ to lead with the fact
-- instead of the old tagline. Safe to re-run.

insert into site_settings (id, hero_title, hero_subtitle)
values (1, 'Travel with people, not crowds.', 'ZaNiheza turns feeling alone in a new place into real connection — young local hosts, small meetups, trips, and the hidden gems only locals know.')
on conflict (id) do update set hero_title = excluded.hero_title, hero_subtitle = excluded.hero_subtitle;

update faqs set answer = 'Launching first in Rwanda for hosting: Kigali, Nyanza and Musanze first, then across Africa. Hosts are based in Kigali, and travellers can be anywhere in the world — as long as you want to discover our destination.'
where question = 'Where are you launching?';

select hero_title, hero_subtitle from site_settings where id = 1;
select question, answer from faqs where question = 'Where are you launching?';
