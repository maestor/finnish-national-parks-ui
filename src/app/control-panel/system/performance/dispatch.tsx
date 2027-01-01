"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
export const Dispatch = ({
  busy,
  start,
  error,
}: {
  busy: boolean;
  start: string;
  error: string;
}) => {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!busy) return;
    let remaining = 40;
    const timer = setInterval(() => {
      router.refresh();
      if (!--remaining) clearInterval(timer);
    }, 30000);
    return () => clearInterval(timer);
  }, [busy, router]);
  return (
    <>
      <Button
        disabled={busy || pending}
        aria-busy={pending}
        onClick={async () => {
          setPending(true);
          setFailed(false);
          try {
            await apiFetch("/api/admin/performance", { method: "POST" });
            router.refresh();
          } catch {
            setFailed(true);
          } finally {
            setPending(false);
          }
        }}
      >
        {start}
      </Button>
      {!!failed && <p role="alert">{error}</p>}
    </>
  );
};
