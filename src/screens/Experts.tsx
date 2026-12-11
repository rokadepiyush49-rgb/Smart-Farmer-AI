import { UnavailableFeature } from "@/components/UnavailableFeature";

export default function Experts() {
  return <UnavailableFeature title="Agricultural experts" message="No verified expert directory is connected. You can send a written request and crop photo to signed-in experts through the shared workspace." link="/scan" action="Request a review" />;
}
