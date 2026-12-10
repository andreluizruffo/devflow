import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { OrganizationContext, type OrganizationContextValue } from './organization-context';
import { organizationKeys, organizationsApi } from './organizations-api';

// Remembers which organization the user was working in across reloads. Only the id is
// stored: the organization itself (name, role) is always fetched from the API.
const STORAGE_KEY = 'devflow.organizationId';

function readStoredId(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelectedId] = useState<string | null>(readStoredId);

  const query = useQuery({ queryKey: organizationKeys.all, queryFn: organizationsApi.list });
  const organizations = useMemo(() => query.data ?? [], [query.data]);

  // If the stored organization is gone (left or deleted), fall back to the first one.
  const current = organizations.find((org) => org.id === selectedId) ?? organizations[0] ?? null;

  const selectOrganization = useCallback((organizationId: string) => {
    setSelectedId(organizationId);
    try {
      window.localStorage.setItem(STORAGE_KEY, organizationId);
    } catch {
      // Storage unavailable (private mode): the selection still works for this page load.
    }
  }, []);

  const value = useMemo<OrganizationContextValue>(
    () => ({
      organizations,
      current,
      isLoading: query.isPending,
      error: query.error,
      selectOrganization,
    }),
    [organizations, current, query.isPending, query.error, selectOrganization],
  );

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}
