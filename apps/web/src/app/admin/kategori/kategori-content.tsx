"use client";

import { useEffect, useState } from "react";
import {
  fetchAdminCategories,
  createAdminCategory,
  updateAdminCategory,
  deleteAdminCategory,
  AdminCategory,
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

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function isActiveValue(value: boolean | number): boolean {
  return value === true || value === 1;
}

export default function AdminKategoriContent() {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form tambah
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newSortOrder, setNewSortOrder] = useState("0");
  const [newActive, setNewActive] = useState(true);

  // Form ubah
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editSortOrder, setEditSortOrder] = useState("0");
  const [editActive, setEditActive] = useState(true);

  const loadCategories = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminCategories();
      setCategories(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat kategori");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createAdminCategory({
        name: newName.trim(),
        slug: newSlug.trim() || slugify(newName),
        sort_order: Number.parseInt(newSortOrder, 10) || 0,
        is_active: newActive,
      });
      setNewName("");
      setNewSlug("");
      setNewSortOrder("0");
      setNewActive(true);
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat kategori");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (category: AdminCategory) => {
    setEditingId(category.id);
    setEditName(category.name);
    setEditSlug(category.slug);
    setEditSortOrder(String(category.sort_order ?? 0));
    setEditActive(isActiveValue(category.is_active));
    setError(null);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId === null) return;
    setSaving(true);
    setError(null);
    try {
      await updateAdminCategory(editingId, {
        name: editName.trim(),
        slug: editSlug.trim(),
        sort_order: Number.parseInt(editSortOrder, 10) || 0,
        is_active: editActive,
      });
      setEditingId(null);
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah kategori");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (category: AdminCategory) => {
    if (!confirm(`Hapus kategori "${category.name}"? Kategori yang masih dipakai artikel akan dinonaktifkan, bukan dihapus permanen.`)) return;
    setError(null);
    try {
      const result = await deleteAdminCategory(category.id);
      if (result.mode === "deactivated") {
        alert(`Kategori "${category.name}" masih dipakai artikel sehingga hanya dinonaktifkan.`);
      }
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus kategori");
    }
  };

  return (
    <div style={{ maxWidth: "1440px", margin: "0 auto", padding: "40px 72px" }}>
      <div style={{ marginBottom: "32px" }}>
        <h1 style={{ fontFamily: headingFont, fontWeight: 700, fontSize: "32px", color: "#472b12", marginBottom: "8px" }}>
          Kelola Kategori
        </h1>
        <p style={{ fontFamily: font, fontSize: "15px", color: "#73695e" }}>
          {categories.length} kategori terdaftar. Kategori nonaktif tidak tampil di situs publik.
        </p>
      </div>

      {error && (
        <div
          style={{ marginBottom: "24px", padding: "12px 16px", borderRadius: "8px", backgroundColor: "#fdecea", color: "#b3261e", fontFamily: font, fontSize: "14px" }}
          role="alert"
        >
          {error}
        </div>
      )}

      {/* Form tambah kategori */}
      <form
        onSubmit={handleCreate}
        style={{ backgroundColor: "white", borderRadius: "12px", padding: "24px", marginBottom: "24px", boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)" }}
      >
        <h2 style={{ fontFamily: headingFont, fontWeight: 700, fontSize: "20px", color: "#472b12", marginBottom: "16px" }}>
          Tambah kategori
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
          <div>
            <label style={labelStyle} htmlFor="new-cat-name">Nama kategori *</label>
            <input
              id="new-cat-name"
              style={inputStyle}
              required
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setNewSlug(slugify(e.target.value));
              }}
              placeholder="mis. Kuliner"
            />
          </div>
          <div>
            <label style={labelStyle} htmlFor="new-cat-slug">Slug *</label>
            <input id="new-cat-slug" style={inputStyle} required value={newSlug} onChange={(e) => setNewSlug(e.target.value)} placeholder="kuliner" />
          </div>
          <div>
            <label style={labelStyle} htmlFor="new-cat-sort">Urutan</label>
            <input id="new-cat-sort" style={inputStyle} type="number" value={newSortOrder} onChange={(e) => setNewSortOrder(e.target.value)} />
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", paddingBottom: "10px" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontFamily: font, fontSize: "14px", color: "#211c17" }}>
              <input type="checkbox" checked={newActive} onChange={(e) => setNewActive(e.target.checked)} />
              Kategori aktif
            </label>
          </div>
        </div>
        <div style={{ marginTop: "16px" }}>
          <button type="submit" style={primaryBtn} disabled={saving}>
            {saving ? "Menyimpan..." : "Tambah kategori"}
          </button>
        </div>
      </form>

      {/* Form ubah kategori */}
      {editingId !== null && (
        <form
          onSubmit={handleUpdate}
          style={{ backgroundColor: "white", borderRadius: "12px", padding: "24px", marginBottom: "24px", boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)", border: "1px solid #e8590d" }}
        >
          <h2 style={{ fontFamily: headingFont, fontWeight: 700, fontSize: "20px", color: "#472b12", marginBottom: "16px" }}>
            Ubah kategori
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
            <div>
              <label style={labelStyle} htmlFor="edit-cat-name">Nama kategori *</label>
              <input id="edit-cat-name" style={inputStyle} required value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="edit-cat-slug">Slug *</label>
              <input id="edit-cat-slug" style={inputStyle} required value={editSlug} onChange={(e) => setEditSlug(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="edit-cat-sort">Urutan</label>
              <input id="edit-cat-sort" style={inputStyle} type="number" value={editSortOrder} onChange={(e) => setEditSortOrder(e.target.value)} />
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", paddingBottom: "10px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontFamily: font, fontSize: "14px", color: "#211c17" }}>
                <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} />
                Kategori aktif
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

      {/* Tabel kategori */}
      <div style={{ backgroundColor: "white", borderRadius: "12px", overflow: "hidden", boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)" }}>
        {loading ? (
          <div style={{ padding: "40px", textAlign: "center" }}>
            <p style={{ fontFamily: font, color: "#73695e" }}>Memuat...</p>
          </div>
        ) : categories.length === 0 ? (
          <div style={{ padding: "40px", textAlign: "center" }}>
            <p style={{ fontFamily: font, color: "#73695e" }}>Belum ada kategori.</p>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ backgroundColor: "#fff9f2" }}>
                  {["Nama", "Slug", "Urutan", "Status", "Aksi"].map((h) => (
                    <th key={h} style={{ textAlign: "left", padding: "16px 20px", fontFamily: font, fontSize: "13px", fontWeight: 600, color: "#73695e", borderBottom: "1px solid #f0ebe5" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr key={category.id}>
                    <td style={{ padding: "16px 20px", fontFamily: font, fontSize: "15px", color: "#211c17", borderBottom: "1px solid #f0ebe5" }}>
                      {category.name}
                    </td>
                    <td style={{ padding: "16px 20px", fontFamily: font, fontSize: "14px", color: "#73695e", borderBottom: "1px solid #f0ebe5" }}>
                      {category.slug}
                    </td>
                    <td style={{ padding: "16px 20px", fontFamily: font, fontSize: "14px", color: "#73695e", borderBottom: "1px solid #f0ebe5" }}>
                      {category.sort_order}
                    </td>
                    <td style={{ padding: "16px 20px", borderBottom: "1px solid #f0ebe5" }}>
                      <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: 600, backgroundColor: isActiveValue(category.is_active) ? "#e8590d" : "#73695e", color: "white", fontFamily: font }}>
                        {isActiveValue(category.is_active) ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td style={{ padding: "16px 20px", borderBottom: "1px solid #f0ebe5" }}>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button style={secondaryBtn} onClick={() => startEdit(category)}>Ubah</button>
                        <button style={secondaryBtn} onClick={() => handleDelete(category)}>Hapus</button>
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
