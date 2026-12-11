import { ShoppingCart } from "lucide-react";
import { DashboardLayout } from "./DashboardLayout";
import WorkflowBoard from "@/components/WorkflowBoard";
import { useAccount } from "@/hooks/useAccount";

export default function FactoryDashboard() {
  const { user } = useAccount();
  return <DashboardLayout brand="Smart Farmer AI" role="Factory console" nav={[{ key: "workspace", label: "Offers and orders", icon: ShoppingCart }]} active="workspace" onNavigate={() => {}} user={{ name: user?.role === "factory" ? user.name : "Factory", sub: user?.role === "factory" ? user.email : "Sign in", hue: "#8A6A4F" }}><WorkflowBoard role="factory" /></DashboardLayout>;
}
