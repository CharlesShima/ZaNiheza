-- Vibe retag (Charles, 2026-12-15): venues use vibe words, never people
-- words, and a library is Culture, never Nightlife. App already shows
-- these retags; run this to make the database match.
update linkup_venues set category = 'Culture' where slug = 'vancouver-public-library-vancouver';
update linkup_venues set category = 'Hiking'  where slug = 'lekki-leisure-lake';
update linkup_venues set category = 'Food'    where slug = 'zaria-court-kigali';
update linkup_venues set category = 'Posh'    where slug = 'onomo-hotel-kigali';
update linkup_venues set category = 'Food'    where category = 'Foodies';
update linkup_venues set category = 'Hiking'  where category = 'Hikers';
