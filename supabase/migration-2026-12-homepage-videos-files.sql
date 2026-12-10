-- Homepage videos: clean native players, TikTok-style (2026-12-09)
-- Run this AFTER the code push that follows commit 6cee4be. The new code plays
-- files from /media/... directly; the old code would read these paths as
-- Storage paths, so the push must land first.
--
-- The two reel files live in the repo at public/media/ (downloaded from the
-- creators' reels; Charles is handling permission). No Storage upload needed:
-- the Kigali video is back to the file already deployed with the site.
-- Captions: Sports Day / Night Life / Craft Workshop.
-- Safe to re-run: each update matches one row.

update homepage_videos
set title = 'Sports Day',
    caption = 'People out running on a palm-lined Kigali road',
    kind = 'file',
    storage_path = '/media/kigali-sunday.mp4',
    poster_path = '/media/kigali-sunday.jpg',
    instagram_url = null
where title = 'Kigali on a Sunday morning';

update homepage_videos
set title = 'Night Life',
    caption = 'Atmosfera — Kigali nights',
    kind = 'file',
    storage_path = '/media/atmosfera-reel.mp4',
    poster_path = '/media/atmosfera-reel.jpg',
    instagram_url = null
where instagram_url = 'https://www.instagram.com/reel/DbxRhHhOvU1/';

update homepage_videos
set title = 'Craft Workshop',
    caption = 'Monthly craft workshops in Kigali — @createclubkigali',
    kind = 'file',
    storage_path = '/media/create-club-reel.mp4',
    poster_path = '/media/create-club-reel.jpg',
    instagram_url = null
where instagram_url = 'https://www.instagram.com/reel/Df2fxinI-JT/';

select title, kind, storage_path, sort_order, is_published from homepage_videos order by sort_order;
