"use client";

import { useEffect, useState } from "react";
import {
  fetchAdminUsers,
  createAdminUser,
  updateAdminUser,
  deleteAdminUser,
  AdminUser,
} from "@/lib/admin-api";

const font = "var(--font-plus-jakarta-sans)";
const headingFont = "var(--font-playfair-display)";

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  border: "1px solid #e5e0da",
  borderRadius: "8px",
  backgroundColor: "#fff9f2",
  color: "#211c17",
  fontFamily: font,
  fontSize: "14px",
  outline: "none",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontFamily: font,
  fontSize: "13px",
  fontWeight: 600,
  color: "#472b12",
  marginBottom: "6px",
};

const primaryBtn: React.CSSProperties = {
  padding: "10px 18px",
  backgroundColor: "#e8590d",
  color: "white",
  fontFamily: font,
  fontSize: "14px",
  fontWeight: 600,
  borderRadius: "8px",
  border: "none",
  cursor: "pointer",
};

const secondaryBtn: React.CSSProperties = {
  padding: "8px 14px",
  backgroundColor: "#ffedde",
  color: "#e8590d",
  fontFamily: font,
  fontSize: "13px",
  fontWeight: 600,
  borderRadius: "6px",
  border: "none",
  cursor: "pointer",
};

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminPenggunaContent() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form tambah
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<"editor" | "admin">("editor");

  // Form ubah
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<"editor" | "admin">("editor");
  const [editPassword, setEditPassword] = useState("");
  const [editActive, setEditActive] = useState(true);

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminUsers();
      setUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pengguna");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createAdminUser({
        email: newEmail.trim(),
        password: newPassword,
        role: newRole,
        display_name: newName.trim() || undefined,
      });
      setNewEmail("");
      setNewPassword("");
      setNewName("");
      setNewRole("editor");
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat pengguna");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (user: AdminUser) => {
    setEditingId(user.id);
    setEditName(user.display_name ?? user.name ?? "");
    setEditRole(user.role);
    setEditPassword("");
    setEditActive(user.is_active);
    setError(null);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId === null) return;
    setSaving(true);
    setError(null);
    try {
      const data: Parameters<typeof updateAdminUser>[1] = {
        display_name: editName.trim(),
        role: editRole,
        is_active: editActive,
      };
      if (editPassword) data.password = editPassword;
      await updateAdminUser(editingId, data);
      setEditingId(null);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah pengguna");
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (user: AdminUser) => {
    if (!confirm(`Nonaktifkan pengguna "${user.email}"? Pengguna ini tidak akan bisa login.`)) return;
    setError(null);
    try {
      await deleteAdminUser(user.id);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menonaktifkan pengguna");
    }
  };

  const handleToggleActive = async (user: AdminUser) => {
    setError(null);
    try {
      await updateAdminUser(user.id, { is_active: !user.is_active });
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status pengguna");
    }
  };

  return (
    <div style={{ maxWidth: "1440px", margin: "0 auto", padding: "40px 72px" }}>
      <div style={{ marginBottom: "32px" }}>
        <h1
          style={{
            fontFamily: headingFont,
            fontWeight: 700,
            fontSize: "32px",
            color: "#472b12",
            marginBottom: "8px",
          }}
        >
          Kelola Pengguna
        </h1>
        <p style={{ fontFamily: font, fontSize: "15px", color: "#73695e" }}>
          {users.length} pengguna terdaftar. Penghapusan bersifat menonaktifkan akun, bukan menghapus permanen.
        </p>
      </div>

      {error && (
        <div
          style={{
            marginBottom: "24px",
            padding: "12px 16px",
            borderRadius: "8px",
            backgroundColor: "#fdecea",
            color: "#b3261e",
            fontFamily: font,
            fontSize: "14px",
          }}
          role="alert"
        >
          {error}
        </div>
      )}

      {/* Form tambah pengguna */}
      <form
        onSubmit={handleCreate}
        style={{
          backgroundColor: "white",
          borderRadius: "12px",
          padding: "24px",
          marginBottom: "24px",
          boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)",
        }}
      >
        <h2 style={{ fontFamily: headingFont, fontWeight: 700, fontSize: "20px", color: "#472b12", marginBottom: "16px" }}>
          Tambah pengguna
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
          <div>
            <label style={labelStyle} htmlFor="new-name">Nama tampilan</label>
            <input id="new-name" style={inputStyle} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nama lengkap" />
          </div>
          <div>
            <label style={labelStyle} htmlFor="new-email">Email *</label>
            <input id="new-email" style={inputStyle} type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="nama@contoh.com" />
          </div>
          <div>
            <label style={labelStyle} htmlFor="new-password">Password * (min. 8 karakter)</label>
            <input id="new-password" style={inputStyle} type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Password" />
          </div>
          <div>
            <label style={labelStyle} htmlFor="new-role">Peran</label>
            <select id="new-role" style={inputStyle} value={newRole} onChange={(e) => setNewRole(e.target.value as "editor" | "admin")}>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </div>
        <div style={{ marginTop: "16px" }}>
          <button type="submit" style={primaryBtn} disabled={saving}>
            {saving ? "Menyimpan..." : "Tambah pengguna"}
          </button>
        </div>
      </form>

      {/* Form ubah pengguna */}
      {editingId !== null && (
        <form
          onSubmit={handleUpdate}
          style={{
            backgroundColor: "white",
            borderRadius: "12px",
            padding: "24px",
            marginBottom: "24px",
            boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)",
            border: "1px solid #e8590d",
          }}
        >
          <h2 style={{ fontFamily: headingFont, fontWeight: 700, fontSize: "20px", color: "#472b12", marginBottom: "16px" }}>
            Ubah pengguna
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
            <div>
              <label style={labelStyle} htmlFor="edit-name">Nama tampilan</label>
              <input id="edit-name" style={inputStyle} value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="edit-role">Peran</label>
              <select id="edit-role" style={inputStyle} value={editRole} onChange={(e) => setEditRole(e.target.value as "editor" | "admin")}>
                <option value="editor">Editor</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label style={labelStyle} htmlFor="edit-password">Password baru (kosongkan jika tetap)</label>
              <input id="edit-password" style={inputStyle} type="password" minLength={8} value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder="Min. 8 karakter" />
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", paddingBottom: "10px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontFamily: font, fontSize: "14px", color: "#211c17" }}>
                <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} />
                Akun aktif
              </label>
            </div>
          </div>
          <div style={{ marginTop: "16px", display: "flex", gap: "12px" }}>
            <button type="submit" style={primaryBtn} disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan perubahan"}
            </button>
            <button type="button" style={secondaryBtn} onClick={() => setEditingId(null)}>
              Batal
            </button>
          </div>
        </form>
      )}

      {/* Tabel pengguna */}
      <div style={{ backgroundColor: "white", borderRadius: "12px", overflow: "hidden", boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)" }}>
        {loading ? (
          <div style={{ padding: "40px", textAlign: "center" }}>
            <p style={{ fontFamily: font, color: "#73695e" }}>Memuat...</p>
          </div>
        ) : users.length === 0 ? (
          <div style={{ padding: "40px", textAlign: "center" }}>
            <p style={{ fontFamily: font, color: "#73695e" }}>Belum ada pengguna.</p>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ backgroundColor: "#fff9f2" }}>
                  {["Nama", "Email", "Peran", "Status", "Login terakhir", "Aksi"].map((h) => (
                    <th key={h} style={{ textAlign: "left", padding: "16px 20px", fontFamily: font, fontSize: "13px", fontWeight: 600, color: "#73695e", borderBottom: "1px solid #f0ebe5" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td style={{ padding: "16px 20px", fontFamily: font, fontSize: "15px", color: "#211c17", borderBottom: "1px solid #f0ebe5" }}>
                      {user.display_name || user.name || "-"}
                    </td>
                    <td style={{ padding: "16px 20px", fontFamily: font, fontSize: "14px", color: "#73695e", borderBottom: "1px solid #f0ebe5" }}>
                      {user.email}
                    </td>
                    <td style={{ padding: "16px 20px", fontFamily: font, fontSize: "14px", color: "#73695e", borderBottom: "1px solid #f0ebe5", textTransform: "capitalize" }}>
                      {user.role}
                    </td>
                    <td style={{ padding: "16px 20px", borderBottom: "1px solid #f0ebe5" }}>
                      <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: 600, backgroundColor: user.is_active ? "#e8590d" : "#73695e", color: "white", fontFamily: font }}>
                        {user.is_active ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td style={{ padding: "16px 20px", fontFamily: font, fontSize: "14px", color: "#73695e", borderBottom: "1px solid #f0ebe5" }}>
                      {formatDate(user.last_login_at)}
                    </td>
                    <td style={{ padding: "16px 20px", borderBottom: "1px solid #f0ebe5" }}>
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <button style={secondaryBtn} onClick={() => startEdit(user)}>Ubah</button>
                        {user.is_active ? (
                          <button style={secondaryBtn} onClick={() => handleDeactivate(user)}>Nonaktifkan</button>
                        ) : (
                          <button style={secondaryBtn} onClick={() => handleToggleActive(user)}>Aktifkan</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
