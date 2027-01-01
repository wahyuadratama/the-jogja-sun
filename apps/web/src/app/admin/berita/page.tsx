import AdminProtectedLayout from "../admin-protected-layout";
import AdminBeritaContent from "./berita-content";

export default function AdminBeritaPage() {
  return (
    <AdminProtectedLayout>
      <AdminBeritaContent />
    </AdminProtectedLayout>
  );
}
