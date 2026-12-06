-- Add a no-additional-streaming-platform-cost YouTube Live option.
ALTER TABLE broadcast_settings ADD COLUMN broadcast_provider TEXT NOT NULL DEFAULT 'youtube';
ALTER TABLE broadcast_settings ADD COLUMN youtube_video_id TEXT;
