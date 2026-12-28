"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";

interface StudentProfileData {
  id: string;
  studentCode: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  preferredLanguage: "es" | "en";
  modality: string;
  currentAcademicLevel: string;
  enrollmentStatus: string;
}

export default function StudentProfilePage() {
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [guardians, setGuardians] = useState<
    Array<{ fullName: string; relationshipType: string; isPrimaryGuardian: boolean }>
  >([]);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"es" | "en">("es");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/student/profile")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) throw new Error(json.error);
        if (json.profile) {
          setProfile(json.profile);
          setPhone(json.profile.phone ?? "");
          setAddress(json.profile.address ?? "");
          setPreferredLanguage(json.profile.preferredLanguage ?? "es");
        }
        setGuardians(json.guardians ?? []);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load profile")
      );
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      const res = await fetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phone.trim() || null,
          address: address.trim() || null,
          preferredLanguage,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Update failed");
      setSaved("Profile preferences saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile / Mi Perfil"
        description="Review your institutional student record and update your allowed contact and language preferences."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}
      {saved && (
        <Alert variant="success" title="Saved">
          {saved}
        </Alert>
      )}

      {!profile ? (
        <Card className="p-6 text-sm text-[#777777]">Loading your profile...</Card>
      ) : (
        <>
          <Card className="p-5 grid gap-3 md:grid-cols-3 text-sm">
            <div>
              <p className="text-xs uppercase text-[#777777]">Student Legal Name</p>
              <p className="font-medium text-[#171717]">{profile.fullName}</p>
              <p className="text-xs font-mono text-[#777777]">{profile.studentCode}</p>
            </div>
            <div>
              <p className="text-xs uppercase text-[#777777]">Institutional Email</p>
              <p className="text-[#171717]">{profile.email}</p>
            </div>
            <div>
              <p className="text-xs uppercase text-[#777777]">Academic Status</p>
              <div className="mt-1 flex gap-2">
                <Badge variant="gold">{profile.currentAcademicLevel}</Badge>
                <Badge variant="default">{profile.enrollmentStatus}</Badge>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-[#171717]">
                    Phone Number
                  </label>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#171717]">
                    Preferred Language / Idioma Preferido
                  </label>
                  <Select
                    value={preferredLanguage}
                    onChange={(e) =>
                      setPreferredLanguage(e.target.value as "es" | "en")
                    }
                    options={[
                      { value: "es", label: "Español" },
                      { value: "en", label: "English" },
                    ]}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-medium text-[#171717]">
                    Residential Address
                  </label>
                  <Input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, City, NJ, ZIP"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="gold" disabled={saving}>
                  {saving ? "Saving..." : "Save Contact Preferences"}
                </Button>
              </div>
            </form>
          </Card>

          {guardians.length > 0 && (
            <Card className="p-5 space-y-2">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171717]">
                Verified Parent / Guardian Contacts
              </h2>
              <div className="divide-y divide-[#E7E5E0] text-sm">
                {guardians.map((g, idx) => (
                  <div key={idx} className="flex items-center justify-between py-2">
                    <span>
                      {g.fullName} ({g.relationshipType})
                    </span>
                    {g.isPrimaryGuardian && <Badge variant="gold">Primary</Badge>}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
