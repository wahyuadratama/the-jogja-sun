import AdminProtectedLayout from "../admin-protected-layout";
import AdminKategoriContent from "./kategori-content";

export default function AdminKategoriPage() {
  return (
    <AdminProtectedLayout>
      <AdminKategoriContent />
    </AdminProtectedLayout>
  );
}
