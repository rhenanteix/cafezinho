import type { Metadata } from "next";
import { ForgotPasswordView } from "@/views/screens/ForgotPasswordView";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default function Page() {
  return <ForgotPasswordView />;
}
