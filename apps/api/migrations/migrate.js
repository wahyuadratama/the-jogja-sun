const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const mysql = require("mysql2/promise");

dotenv.config();

async function main() {
  const missing = ["DB_HOST", "DB_PORT", "DB_USER", "DB_NAME"].filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Environment wajib tidak lengkap: ${missing.join(", ")}`);
  }

  const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME,
  });

  try {
    await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);

    const migrationDir = __dirname;
    const files = fs.readdirSync(migrationDir)
      .filter((name) => /^\d+_.*\.sql$/.test(name))
      .sort();

    for (const file of files) {
      const [rows] = await pool.query("SELECT id FROM schema_migrations WHERE name = ?", [file]);
      if (rows.length > 0) {
        console.log(`SKIP ${file}`);
        continue;
      }

      const sql = fs.readFileSync(path.join(migrationDir, file), "utf8");
      const statements = sql.split(/;\s*(?:\r?\n|$)/).map((item) => item.trim()).filter(Boolean);
      await pool.query("START TRANSACTION");
      try {
        for (const statement of statements) {
          await pool.query(statement);
        }
        await pool.query("INSERT INTO schema_migrations (name) VALUES (?)", [file]);
        await pool.query("COMMIT");
        console.log(`APPLIED ${file}`);
      } catch (error) {
        await pool.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
