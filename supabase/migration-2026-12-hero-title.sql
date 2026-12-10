-- Swap the live homepage H1 to the product-first headline (2026-12-07 decision,
-- applied 2026-12-09). The hero reads site_settings at runtime: no deploy needed.
-- Also rewords the "Where are you launching?" FAQ to lead with the fact
-- instead of the old tagline. Safe to re-run.

insert into site_settings (id, hero_title)
values (1, 'Travel with people, not crowds.')
on conflict (id) do update set hero_title = excluded.hero_title;

update faqs set answer = 'Launching first in Rwanda for hosting: Kigali, Nyanza and Musanze first, then across Africa. Hosts are based in Kigali, and travellers can be anywhere in the world — as long as you want to discover our destination.'
where question = 'Where are you launching?';

select hero_title from site_settings where id = 1;
select question, answer from faqs where question = 'Where are you launching?';
