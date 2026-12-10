import { createContext } from 'react';
import type { OrganizationSummary } from './organizations-api';

export type OrganizationContextValue = {
  organizations: OrganizationSummary[];
  // null while loading or when the user belongs to no organization.
  current: OrganizationSummary | null;
  isLoading: boolean;
  error: unknown;
  selectOrganization: (organizationId: string) => void;
};

export const OrganizationContext = createContext<OrganizationContextValue | null>(null);
