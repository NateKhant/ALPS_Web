import type { Metadata } from "next";
import AdminPanel from "@/features/admin/AdminPanel";

export const metadata: Metadata = { title: "ALPS · Admin" };

export default function AdminPage() {
  return <AdminPanel />;
}
