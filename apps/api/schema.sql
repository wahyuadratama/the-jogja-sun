-- schema.sql - skema akhir The Jogja Sun
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  email VARCHAR(200) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('editor','admin') NOT NULL DEFAULT 'admin',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at DATETIME NULL,
  display_name VARCHAR(200) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS articles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(255) NOT NULL UNIQUE,
  title VARCHAR(500) NOT NULL,
  excerpt TEXT,
  content LONGTEXT,
  category VARCHAR(50) NOT NULL,
  cover_url VARCHAR(500),
  alt_text VARCHAR(500),
  author VARCHAR(200),
  published_at DATETIME,
  status ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  category_id INT NOT NULL,
  author_id INT NULL,
  content_type ENUM('article', 'video') NOT NULL DEFAULT 'article',
  video_source_type ENUM('embed', 'upload') NULL,
  video_provider VARCHAR(50) NULL,
  video_external_id VARCHAR(11) NULL,
  video_file_path VARCHAR(500) NULL,
  video_mime_type VARCHAR(100) NULL,
  video_size_bytes BIGINT NULL,
  video_duration_seconds INT NULL,
  video_width INT NULL,
  video_height INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_articles_status_published (status, published_at),
  INDEX idx_articles_category_status_published (category_id, status, published_at),
  INDEX idx_articles_content_status_published (content_type, status, published_at),
  INDEX idx_articles_author_id (author_id),
  FULLTEXT INDEX ft_articles_search (title, excerpt, content, author),
  CONSTRAINT fk_articles_category FOREIGN KEY (category_id) REFERENCES categories(id),
  CONSTRAINT fk_articles_author FOREIGN KEY (author_id) REFERENCES admins(id),
  CONSTRAINT chk_articles_content_video CHECK (
    (content_type = 'article' AND video_source_type IS NULL AND video_provider IS NULL AND video_external_id IS NULL AND video_file_path IS NULL AND video_mime_type IS NULL AND video_size_bytes IS NULL AND video_duration_seconds IS NULL AND video_width IS NULL AND video_height IS NULL)
    OR (content_type = 'video' AND video_source_type = 'embed' AND video_provider = 'youtube' AND video_external_id IS NOT NULL AND video_file_path IS NULL)
    OR (content_type = 'video' AND video_source_type = 'upload' AND video_file_path IS NOT NULL AND video_external_id IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS video_uploads (
  id CHAR(36) NOT NULL PRIMARY KEY,
  owner_id INT NOT NULL,
  article_id INT NULL UNIQUE,
  status ENUM('uploading','completed','attached','cancelled','expired') NOT NULL DEFAULT 'uploading',
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes BIGINT UNSIGNED NOT NULL,
  chunk_size INT UNSIGNED NOT NULL,
  total_chunks INT UNSIGNED NOT NULL,
  final_path VARCHAR(500) NULL,
  sha256 CHAR(64) NULL,
  duration_seconds INT UNSIGNED NULL,
  width INT UNSIGNED NULL,
  height INT UNSIGNED NULL,
  video_codec VARCHAR(50) NULL,
  audio_codec VARCHAR(50) NULL,
  expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  CONSTRAINT fk_video_upload_owner FOREIGN KEY (owner_id) REFERENCES admins(id),
  CONSTRAINT fk_video_upload_article FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE SET NULL,
  INDEX idx_video_upload_owner_status (owner_id, status),
  INDEX idx_video_upload_status_expiry (status, expires_at),
  INDEX idx_video_upload_completed (status, completed_at),
  CONSTRAINT chk_video_upload_size CHECK (size_bytes > 0 AND size_bytes <= 209715200),
  CONSTRAINT chk_video_upload_chunks CHECK (chunk_size >= 65536 AND total_chunks > 0)
);

INSERT IGNORE INTO categories (slug, name, sort_order, is_active) VALUES
  ('budaya','Budaya',10,TRUE),
  ('wisata','Wisata',20,TRUE),
  ('pendidikan','Pendidikan',30,TRUE),
  ('umum','Umum',40,TRUE),
  ('video','Video',999,FALSE);
