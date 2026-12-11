import { Link } from "react-router-dom";
import { Card, ScreenHeader } from "@/components/ui";

export function UnavailableFeature({ title, message, link, action }: { title: string; message: string; link: string; action: string }) {
  return <div className="min-h-dvh"><ScreenHeader title={title} /><div className="px-5 pb-32"><Card className="mt-4 text-canopy"><p className="text-sm">{message}</p><Link to={link} className="mt-4 inline-block font-bold text-leaf underline">{action}</Link></Card></div></div>;
}
