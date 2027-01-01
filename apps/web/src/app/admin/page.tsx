import AdminProtectedLayout from "./admin-protected-layout";
import AdminDashboardContent from "./dashboard-content";

export default function AdminDashboardPage() {
  return (
    <AdminProtectedLayout>
      <AdminDashboardContent />
    </AdminProtectedLayout>
  );
}
