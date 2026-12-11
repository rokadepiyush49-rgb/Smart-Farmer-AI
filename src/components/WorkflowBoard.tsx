import SharedWorkflow from "./SharedWorkflow";
import type { Role } from "@/services/shared";

export default function WorkflowBoard({ role }: { role: Role }) {
  return <SharedWorkflow role={role} />;
}
