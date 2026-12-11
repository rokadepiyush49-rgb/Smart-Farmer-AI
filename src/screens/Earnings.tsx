import { UnavailableFeature } from "@/components/UnavailableFeature";

export default function Earnings() {
  return <UnavailableFeature title="Payments" message="Payment processing is not connected. The app has no verified earnings or transaction history to display." link="/workspace" action="View my offers" />;
}
