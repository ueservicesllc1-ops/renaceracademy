"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export default function PublicVerifyIndexPage() {
  const router = useRouter();
  const [code, setCode] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/verify/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 space-y-6">
      <div className="text-center space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#C5A46D]">
          Renacer Music Academy
        </p>
        <h1 className="font-serif text-3xl text-[#171717]">
          Official Credential Verification
        </h1>
        <p className="text-sm text-[#777777]">
          Enter the verification code printed on a Renacer Music Academy certificate or diploma (format: RMA-XXXX-XXXX-XXXX).
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            required
            placeholder="RMA-XXXX-XXXX-XXXX"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="font-mono uppercase"
          />
          <Button type="submit" variant="gold" fullWidth>
            Verify Credential / Verificar Credencial
          </Button>
        </form>
      </Card>
    </div>
  );
}
