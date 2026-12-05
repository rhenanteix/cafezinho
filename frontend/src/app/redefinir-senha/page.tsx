import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordView } from "@/views/screens/ResetPasswordView";

export const metadata: Metadata = { title: "Criar nova senha" };

export default function Page() {
  return (
    <Suspense>
      <ResetPasswordView />
    </Suspense>
  );
}
