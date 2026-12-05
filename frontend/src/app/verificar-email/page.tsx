import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyEmailView } from "@/views/screens/VerifyEmailView";

export const metadata: Metadata = { title: "Confirmar e-mail" };

export default function Page() {
  return (
    <Suspense>
      <VerifyEmailView />
    </Suspense>
  );
}
