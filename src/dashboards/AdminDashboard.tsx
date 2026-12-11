import { LayoutGrid } from "lucide-react";
import { DashboardLayout } from "./DashboardLayout";
import WorkflowBoard from "@/components/WorkflowBoard";
import { useAccount } from "@/hooks/useAccount";

export default function AdminDashboard() {
  const { user } = useAccount();
  return <DashboardLayout brand="Smart Farmer AI" role="Admin console" nav={[{ key: "workspace", label: "Shared records", icon: LayoutGrid }]} active="workspace" onNavigate={() => {}} user={{ name: user?.role === "admin" ? user.name : "Admin", sub: user?.role === "admin" ? user.email : "Sign in", hue: "#0F3D2E" }}><WorkflowBoard role="admin" /></DashboardLayout>;
}
