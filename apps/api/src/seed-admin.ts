import * as readline from "readline";
import bcrypt from "bcryptjs";
import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function ask(question: string): Promise<string> {
  return new Promise((resolve) => rl.question(question, resolve));
}

async function main() {
  console.log("=== Buat Akun Admin The Jogja Sun ===");
  const name = await ask("Nama: ");
  const email = await ask("Email: ");
  const password = await ask("Password: ");

  if (!name.trim() || !email.trim() || !password.trim()) {
    console.error("Nama, email, dan password tidak boleh kosong.");
    rl.close();
    process.exit(1);
  }

  const pool = await mysql.createPool({
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "the_jogja_sun",
  });

  try {
    const hash = await bcrypt.hash(password, 12);
    await pool.query(
      "INSERT INTO admins (name, email, password_hash) VALUES (?, ?, ?)",
      [name.trim(), email.trim(), hash]
    );
    console.log(`\nAkun admin "${name.trim()}" berhasil dibuat.`);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("Duplicate entry")) {
      console.error("Email sudah terdaftar.");
    } else {
      console.error("Gagal membuat akun:", msg);
    }
    process.exit(1);
  } finally {
    rl.close();
    await pool.end();
  }
}

main();
