import { apiRequest } from '../../lib/api';
import type { AssignableRole, MemberRole } from './roles';

export type OrganizationSummary = {
  id: string;
  name: string;
  slug: string;
  role: MemberRole;
  memberCount: number;
  createdAt: string;
};

export type Member = {
  userId: string;
  name: string;
  email: string;
  role: MemberRole;
  joinedAt: string;
};

export const organizationsApi = {
  list: () =>
    apiRequest<{ organizations: OrganizationSummary[] }>('/organizations').then(
      (data) => data.organizations,
    ),

  create: (name: string) =>
    apiRequest<{ organization: OrganizationSummary }>('/organizations', {
      method: 'POST',
      body: { name },
    }).then((data) => data.organization),

  rename: (organizationId: string, name: string) =>
    apiRequest<{ organization: OrganizationSummary }>(`/organizations/${organizationId}`, {
      method: 'PATCH',
      body: { name },
    }).then((data) => data.organization),

  remove: (organizationId: string) =>
    apiRequest<void>(`/organizations/${organizationId}`, { method: 'DELETE' }),

  listMembers: (organizationId: string) =>
    apiRequest<{ members: Member[] }>(`/organizations/${organizationId}/members`).then(
      (data) => data.members,
    ),

  addMember: (organizationId: string, input: { email: string; role: AssignableRole }) =>
    apiRequest<{ member: Member }>(`/organizations/${organizationId}/members`, {
      method: 'POST',
      body: input,
    }).then((data) => data.member),

  changeRole: (organizationId: string, userId: string, role: AssignableRole) =>
    apiRequest<{ member: Member }>(`/organizations/${organizationId}/members/${userId}`, {
      method: 'PATCH',
      body: { role },
    }).then((data) => data.member),

  removeMember: (organizationId: string, userId: string) =>
    apiRequest<void>(`/organizations/${organizationId}/members/${userId}`, { method: 'DELETE' }),
};

// Query keys in one place, so invalidation after a mutation never misses a cache entry.
export const organizationKeys = {
  all: ['organizations'] as const,
  members: (organizationId: string) => ['organizations', organizationId, 'members'] as const,
};
