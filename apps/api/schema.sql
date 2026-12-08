-- schema.sql — The Jogja Sun
-- Jalankan di phpMyAdmin setelah buat database the_jogja_sun

CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL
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
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  email VARCHAR(200) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed kategori awal
INSERT IGNORE INTO categories (slug, name) VALUES
  ('budaya', 'Budaya'),
  ('wisata', 'Wisata'),
  ('pendidikan', 'Pendidikan'),
  ('umum', 'Umum'),
  ('video', 'Video');
