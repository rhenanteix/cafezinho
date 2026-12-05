import type { Metadata } from "next";
import { CancelSubscriptionView } from "@/views/screens/CancelSubscriptionView";

export const metadata: Metadata = { title: "Cancelar assinatura mensal" };

export default function Page() {
  return <CancelSubscriptionView />;
}
