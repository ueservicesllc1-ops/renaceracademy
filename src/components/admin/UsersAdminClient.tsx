"use client";

import * as React from "react";
import { Plus, Search } from "lucide-react";
import type { UserDocument } from "@/lib/db/models";
import {
  ACCOUNT_STATUSES,
  OFFICIAL_ROLES,
  ROLE_LABELS,
  type AccountStatus,
  type UserRole,
} from "@/lib/auth/roles";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Modal,
  Select,
  StatusIndicator,
  Table,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function UsersAdminClient({
  canManageRoles,
  canSuspend,
}: {
  canManageRoles: boolean;
  canSuspend: boolean;
}) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<UserDocument[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");

  const [roleTarget, setRoleTarget] = React.useState<UserDocument | null>(null);
  const [selectedRole, setSelectedRole] = React.useState<UserRole>("student");
  const [savingRole, setSavingRole] = React.useState(false);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newEmail, setNewEmail] = React.useState("");
  const [newPhone, setNewPhone] = React.useState("");
  const [newRole, setNewRole] = React.useState<UserRole>("admin_staff");
  const [creating, setCreating] = React.useState(false);
  const [createdResult, setCreatedResult] = React.useState<{
    email: string;
    temporaryPassword: string;
    emailSent: boolean;
  } | null>(null);

  const [statusTarget, setStatusTarget] = React.useState<{
    user: UserDocument;
    nextStatus: AccountStatus;
  } | null>(null);

  const loadUsers = React.useCallback(
    async (cursor?: string | null) => {
      if (!cursor) setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: "20" });
        if (search.trim()) params.set("search", search.trim());
        if (roleFilter) params.set("role", roleFilter);
        if (statusFilter) params.set("status", statusFilter);
        if (cursor) params.set("cursor", cursor);
        const res = await fetch(`/api/admin/users?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load users");
        setItems((prev) => (cursor ? [...prev, ...data.items] : data.items));
        setNextCursor(data.nextCursor ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load users");
      } finally {
        setLoading(false);
      }
    },
    [search, roleFilter, statusFilter]
  );

  React.useEffect(() => {
    const t = setTimeout(() => loadUsers(null), 150);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreatedResult(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: newName.trim(),
          email: newEmail.trim(),
          phone: newPhone.trim() || null,
          role: newRole,
          preferredLanguage: "es",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo crear el usuario");
      setCreatedResult({
        email: data.user.email,
        temporaryPassword: data.temporaryPassword,
        emailSent: Boolean(data.emailSent),
      });
      notify({
        tone: "success",
        title: "Usuario creado",
        message: data.emailSent
          ? `Credenciales enviadas por correo a ${data.user.email}.`
          : `Usuario creado. Comparte la contraseña temporal mostrada.`,
      });
      setNewName("");
      setNewEmail("");
      setNewPhone("");
      loadUsers(null);
    } catch (err) {
      notify({
        tone: "error",
        title: "Error al crear usuario",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleRoleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleTarget) return;
    setSavingRole(true);
    try {
      const res = await fetch("/api/admin/users/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUid: roleTarget.uid,
          newRole: selectedRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Role update failed");
      notify({
        tone: "success",
        title: "Role updated",
        message: "Firestore profile, custom claims, and audit log synchronized.",
      });
      setRoleTarget(null);
      loadUsers(null);
    } catch (err) {
      notify({
        tone: "error",
        title: "Role update blocked",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSavingRole(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!statusTarget) return;
    try {
      const res = await fetch("/api/admin/users/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUid: statusTarget.user.uid,
          newStatus: statusTarget.nextStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      notify({
        tone: "info",
        title: "Account status updated",
        message: `${statusTarget.user.email} is now ${statusTarget.nextStatus}.`,
      });
      loadUsers(null);
    } catch (err) {
      notify({
        tone: "error",
        title: "Status change blocked",
        message: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const columns: TableColumn<UserDocument>[] = [
    {
      key: "user",
      header: "User",
      render: (r) => (
        <div>
          <p className="font-medium text-charcoal">{r.fullName || r.email}</p>
          <p className="text-xs text-neutral-gray">{r.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (r) => <Badge variant="dark">{ROLE_LABELS[r.role].en}</Badge>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusIndicator
          status={r.accountStatus === "active" ? "active" : "error"}
          label={r.accountStatus}
        />
      ),
    },
    {
      key: "verified",
      header: "Email Verified",
      render: (r) => (
        <Badge variant={r.emailVerified ? "success" : "warning"}>
          {r.emailVerified ? "Verified" : "Pending"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="flex justify-end gap-2">
          {canManageRoles && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setRoleTarget(r);
                setSelectedRole(r.role);
              }}
            >
              Role
            </Button>
          )}
          {canSuspend && (
            <Button
              variant={r.accountStatus === "active" ? "outline" : "primary"}
              size="sm"
              onClick={() =>
                setStatusTarget({
                  user: r,
                  nextStatus:
                    r.accountStatus === "active" ? "suspended" : "active",
                })
              }
            >
              {r.accountStatus === "active" ? "Suspend" : "Activate"}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-eyebrow text-gold mb-1">People & Security</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Institutional Users
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Manage platform accounts, role assignments, and account status controls.
          </p>
        </div>
        {canManageRoles && (
          <Button
            variant="gold"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setCreatedResult(null);
              setCreateOpen(true);
            }}
          >
            Crear Usuario / Empleado
          </Button>
        )}
      </div>

      <Card padding="md">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-gray" />
            <Input
              aria-label="Search users"
              placeholder="Search name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={[
              { value: "", label: "All Roles" },
              ...OFFICIAL_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r].en })),
            ]}
          />
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: "", label: "All Statuses" },
              ...ACCOUNT_STATUSES.map((s) => ({ value: s, label: s })),
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading institutional users..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load users"
          description={error}
          onRetry={() => loadUsers(null)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No users found"
          description="No institutional user records match your filter criteria."
        />
      ) : (
        <div className="space-y-4">
          <Table
            columns={columns}
            data={items}
            keyExtractor={(r) => r.uid}
            caption="Institutional user accounts"
          />
          {nextCursor && (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => loadUsers(nextCursor)}
              >
                Load More Users
              </Button>
            </div>
          )}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Crear Usuario / Empleado"
        description="Se generará una contraseña temporal y se enviará por correo. El usuario deberá cambiarla al iniciar sesión."
        size="md"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          {createdResult && (
            <div className="rounded border border-border-gray bg-warm-ivory p-3 text-xs space-y-1">
              <p className="font-semibold text-charcoal">
                Cuenta creada ({createdResult.emailSent ? "Correo enviado ✅" : "Copiar credenciales"}):
              </p>
              <p>
                <strong>Usuario:</strong> {createdResult.email}
              </p>
              <p>
                <strong>Contraseña temporal:</strong>{" "}
                <code>{createdResult.temporaryPassword}</code>
              </p>
            </div>
          )}
          <FormField label="Nombre completo" required>
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Correo electrónico" required>
            <Input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Teléfono (opcional)">
            <Input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
            />
          </FormField>
          <FormField label="Rol asignado" required>
            <Select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              options={OFFICIAL_ROLES.map((r) => ({
                value: r,
                label: `${ROLE_LABELS[r].es} (${ROLE_LABELS[r].en})`,
              }))}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCreateOpen(false)}
            >
              Cerrar
            </Button>
            <Button type="submit" variant="gold" size="sm" disabled={creating}>
              {creating ? "Creando..." : "Crear y Enviar Correo"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(roleTarget)}
        onClose={() => setRoleTarget(null)}
        title={`Assign Role: ${roleTarget?.fullName ?? ""}`}
        size="sm"
      >
        <form onSubmit={handleRoleUpdate} className="space-y-4">
          <FormField label="Institutional Role" htmlFor="usr-role">
            <Select
              id="usr-role"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as UserRole)}
              options={OFFICIAL_ROLES.map((r) => ({
                value: r,
                label: ROLE_LABELS[r].en,
              }))}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setRoleTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={savingRole}>
              Update Role
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleStatusUpdate}
        title={`Change account status to "${statusTarget?.nextStatus ?? ""}"?`}
        description="Suspending an account immediately revokes Firebase refresh tokens. The last active super_admin cannot be suspended."
        destructive={statusTarget?.nextStatus !== "active"}
      />
    </div>
  );
}
