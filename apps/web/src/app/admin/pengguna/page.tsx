import AdminProtectedLayout from "../admin-protected-layout";
import AdminPenggunaContent from "./pengguna-content";

export default function AdminPenggunaPage() {
  return (
    <AdminProtectedLayout>
      <AdminPenggunaContent />
    </AdminProtectedLayout>
  );
}
