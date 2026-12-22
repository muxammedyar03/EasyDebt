"use client";

import { useState } from "react";

import { BadgeCheck, ChevronDown, CreditCard, LogOut, Settings } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import { cn, getInitials } from "@/lib/utils";
import { SettingsDialog } from "@/app/(main)/dashboard/_components/settings-dialog";
import { useRouter } from "next/navigation";

export function AccountSwitcher({
  debtLimit,
  activeUser,
  overdueDays,
  storeName,
}: {
  readonly debtLimit: number;
  readonly overdueDays: number;
  readonly storeName: string;
  readonly activeUser: {
    readonly id: string;
    readonly name: string;
    readonly username?: string;
    readonly email: string;
    readonly avatar: string;
    readonly role: string;
  };
}) {
  const router = useRouter();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleLogout = async () => {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    if (response.ok) {
      window.location.reload();
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={activeUser.name}
          aria-haspopup="menu"
          className="focus-visible:ring-ring flex shrink-0 items-center gap-1 rounded-lg outline-none focus-visible:ring-2"
        >
          <Avatar className="size-10 rounded-lg">
            <AvatarImage src={"/avatars/user.png"} alt={activeUser.name} />
            <AvatarFallback className="rounded-lg">{getInitials(activeUser.name)}</AvatarFallback>
          </Avatar>
          <ChevronDown className="v2-only size-3.5 opacity-60" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-56 space-y-1 rounded-lg" side="bottom" align="end" sideOffset={4}>
        <DropdownMenuItem
          className={cn("p-0", activeUser.id === activeUser.id && "bg-accent/50 border-l-primary border-l-2")}
        >
          <div className="flex w-full items-center justify-between gap-2 px-1 py-1.5">
            <Avatar className="size-9 rounded-lg">
              <AvatarImage src={"/avatars/user.png"} alt={activeUser.name} />
              <AvatarFallback className="rounded-lg">{getInitials(activeUser.name)}</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-semibold">{activeUser.name}</span>
              <span className="truncate text-xs capitalize">{activeUser.role}</span>
            </div>
          </div>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => router.push("/dashboard/profile/me")}>
            <BadgeCheck />
            Profile
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
            <Settings />
            Sozlamalar
          </DropdownMenuItem>
          {/* <DropdownMenuItem onClick={() => router.push("/dashboard/push-notifications")} disabled>
            <Bell />
            Push notificationlar
          </DropdownMenuItem> */}
          <DropdownMenuItem onClick={() => router.push("/dashboard/my-debts")}>
            <CreditCard />
            My debts
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            handleLogout();
          }}
        >
          <LogOut />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        initialDebtLimit={debtLimit}
        initialOverdueDays={overdueDays}
        initialStoreName={storeName}
      />
    </DropdownMenu>
  );
}
