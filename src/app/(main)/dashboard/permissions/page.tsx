import { PermissionsManager } from "./permissions-manager";
import { requirePageAccess } from "@/lib/security/guard";

export default async function PermissionsPage() {
  const { session } = await requirePageAccess("permissions.view");
  return <PermissionsManager isSuperAdmin={session.role === "SUPER_ADMIN"} />;
}
