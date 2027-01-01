import { ReactNode } from "react";
import AdminProtectedLayout from "./admin-protected-layout";

export default function AdminLayout({ children }: { children: ReactNode }) {
  // This layout doesn't do anything, it's just a wrapper
  // Individual pages will use AdminProtectedLayout as needed
  return <>{children}</>;
}
