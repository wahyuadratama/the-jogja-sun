CREATE TABLE IF NOT EXISTS schema_migrations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE admins
  ADD COLUMN role ENUM('editor','admin') NOT NULL DEFAULT 'admin',
  ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN last_login_at DATETIME NULL,
  ADD COLUMN display_name VARCHAR(200) NULL,
  ADD COLUMN updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

ALTER TABLE categories
  ADD COLUMN sort_order INT NOT NULL DEFAULT 0,
  ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

UPDATE categories SET is_active = 0, sort_order = 999 WHERE slug = 'video';
UPDATE categories SET sort_order = 10 WHERE slug = 'budaya';
UPDATE categories SET sort_order = 20 WHERE slug = 'wisata';
UPDATE categories SET sort_order = 30 WHERE slug = 'pendidikan';
UPDATE categories SET sort_order = 40 WHERE slug = 'umum';

ALTER TABLE articles
  ADD COLUMN category_id INT NULL,
  ADD COLUMN author_id INT NULL,
  ADD COLUMN content_type ENUM('article','video') NOT NULL DEFAULT 'article',
  ADD COLUMN video_source_type ENUM('embed','upload') NULL,
  ADD COLUMN video_provider VARCHAR(50) NULL,
  ADD COLUMN video_external_id VARCHAR(11) NULL,
  ADD COLUMN video_file_path VARCHAR(500) NULL,
  ADD COLUMN video_mime_type VARCHAR(100) NULL,
  ADD COLUMN video_size_bytes BIGINT NULL,
  ADD COLUMN video_duration_seconds INT NULL,
  ADD COLUMN video_width INT NULL,
  ADD COLUMN video_height INT NULL;

UPDATE articles a
JOIN categories c ON LOWER(a.category) = LOWER(c.name)
SET a.category_id = c.id;

ALTER TABLE articles
  MODIFY category_id INT NOT NULL,
  ADD CONSTRAINT fk_articles_category FOREIGN KEY (category_id) REFERENCES categories(id),
  ADD CONSTRAINT fk_articles_author FOREIGN KEY (author_id) REFERENCES admins(id),
  ADD INDEX idx_articles_status_published (status, published_at),
  ADD INDEX idx_articles_category_status_published (category_id, status, published_at),
  ADD INDEX idx_articles_content_status_published (content_type, status, published_at),
  ADD INDEX idx_articles_author_id (author_id),
  ADD FULLTEXT INDEX ft_articles_search (title, excerpt, content, author);

ALTER TABLE articles
  ADD CONSTRAINT chk_articles_content_video CHECK (
    (content_type = 'article'
      AND video_source_type IS NULL
      AND video_provider IS NULL
      AND video_external_id IS NULL
      AND video_file_path IS NULL
      AND video_mime_type IS NULL
      AND video_size_bytes IS NULL
      AND video_duration_seconds IS NULL
      AND video_width IS NULL
      AND video_height IS NULL)
    OR
    (content_type = 'video'
      AND video_source_type = 'embed'
      AND video_provider = 'youtube'
      AND video_external_id IS NOT NULL
      AND video_file_path IS NULL)
    OR
    (content_type = 'video'
      AND video_source_type = 'upload'
      AND video_file_path IS NOT NULL
      AND video_external_id IS NULL)
  );
