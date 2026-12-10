-- A build can link one how-to video (YouTube, Twitch or Vimeo). Only the link
-- is stored; the API checks it (backend/internal/store/video.go) and the site
-- plays it in the host's embedded player. NULL means no video.
ALTER TABLE builds ADD COLUMN IF NOT EXISTS video_url text CHECK (video_url IS NULL OR char_length(video_url) BETWEEN 1 AND 300);
