-- STEP 1: look first. Lists inquiries that look like bot spam.
select id, created_at, full_name, email, travelers, travel_date
from inquiries
where travel_date < date '2000-01-01'
   or (full_name !~ ' ' and full_name ~ '[a-z][A-Z].*[a-z][A-Z]' and char_length(full_name) >= 12)
order by created_at desc;

-- STEP 2: if the list above is only spam, run this to delete them.
-- delete from inquiries
-- where travel_date < date '2000-01-01'
--    or (full_name !~ ' ' and full_name ~ '[a-z][A-Z].*[a-z][A-Z]' and char_length(full_name) >= 12);
