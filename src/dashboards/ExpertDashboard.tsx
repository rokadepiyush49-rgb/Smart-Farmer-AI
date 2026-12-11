import { Inbox } from "lucide-react";
import { DashboardLayout } from "./DashboardLayout";
import WorkflowBoard from "@/components/WorkflowBoard";
import { useAccount } from "@/hooks/useAccount";

export default function ExpertDashboard() {
  const { user } = useAccount();
  return <DashboardLayout brand="Smart Farmer AI" role="Expert console" nav={[{ key: "workspace", label: "Requests", icon: Inbox }]} active="workspace" onNavigate={() => {}} user={{ name: user?.role === "expert" ? user.name : "Expert", sub: user?.role === "expert" ? user.email : "Sign in", hue: "#1B7A45" }}><WorkflowBoard role="expert" /></DashboardLayout>;
}
