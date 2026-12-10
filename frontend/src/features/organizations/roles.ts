export type MemberRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type AssignableRole = Exclude<MemberRole, 'OWNER'>;

export const roleLabels: Record<MemberRole, string> = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  MEMBER: 'Member',
};

// Mirrors the backend rules (organization.service.ts). The API is the real gate; the UI
// only hides buttons that would fail anyway.
export function canManageRole(actorRole: MemberRole, targetRole: MemberRole): boolean {
  if (targetRole === 'OWNER') return false;
  if (actorRole === 'OWNER') return true;
  return actorRole === 'ADMIN' && targetRole === 'MEMBER';
}
