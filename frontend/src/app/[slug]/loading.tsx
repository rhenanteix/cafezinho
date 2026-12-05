import { LoaderCircle } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <LoaderCircle className="size-8 animate-spin text-brand-500" />
    </div>
  );
}
