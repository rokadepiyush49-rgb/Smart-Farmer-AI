import { UnavailableFeature } from "@/components/UnavailableFeature";

export default function Transport() {
  return <UnavailableFeature title="Transport" message="No transport provider is connected, so there are no real carriers, prices, routes or arrival times to show. Arrange delivery directly with the factory for now." link="/workspace" action="View my offers" />;
}
