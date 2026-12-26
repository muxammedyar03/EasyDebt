"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

/**
 * The signed-in user's effective permission keys, for hiding buttons they cannot use.
 * Only a convenience for the interface: every API route checks permissions again.
 */
const PermissionsContext = createContext<ReadonlySet<string>>(new Set());

export function PermissionsProvider({
  permissions,
  children,
}: {
  permissions: readonly string[];
  children: ReactNode;
}) {
  const value = useMemo(() => new Set(permissions), [permissions]);
  return <PermissionsContext.Provider value={value}>{children}</PermissionsContext.Provider>;
}

export function useCan(key: string): boolean {
  return useContext(PermissionsContext).has(key);
}

/** The whole permission set, for components that filter several items at once. */
export function usePermissionSet(): ReadonlySet<string> {
  return useContext(PermissionsContext);
}
