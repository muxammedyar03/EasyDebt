import { requirePageAccess } from "@/lib/security/guard";

export default async function ProfileLayout({ children }: { children: React.ReactNode }) {
  await requirePageAccess("profile.view");
  return children;
}
