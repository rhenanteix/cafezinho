import type { Metadata } from "next";
import { ExploreView } from "@/views/screens/ExploreView";

export const metadata: Metadata = {
  title: "Explorar criadores",
  description: "Descubra ilustradores, músicos, escritores, podcasters e mais criadores brasileiros aceitando um café via Pix.",
};

export default function Page() {
  return <ExploreView />;
}
