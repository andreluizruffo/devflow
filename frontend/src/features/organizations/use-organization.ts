import { useContext } from 'react';
import { OrganizationContext, type OrganizationContextValue } from './organization-context';

export function useOrganization(): OrganizationContextValue {
  const context = useContext(OrganizationContext);
  if (!context) throw new Error('useOrganization must be used inside <OrganizationProvider>');
  return context;
}
