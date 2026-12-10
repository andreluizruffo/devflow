import { AppError } from '../../errors/app-error';
import type { MemberRole } from '../../generated/prisma/enums';
import { slugify } from '../../lib/slug';
import { userRepository } from '../users/user.repository';
import {
  organizationRepository,
  type MemberRecord,
  type OrganizationRecord,
} from './organization.repository';
import type { AssignableRole } from './organization.schemas';

export type OrganizationSummary = {
  id: string;
  name: string;
  slug: string;
  role: MemberRole;
  memberCount: number;
  createdAt: Date;
};

export type Member = {
  userId: string;
  name: string;
  email: string;
  role: MemberRole;
  joinedAt: Date;
};

// Who the caller is inside the organization (set by the requireMembership middleware).
type Actor = { userId: string; role: MemberRole };

function toSummary(record: OrganizationRecord, role: MemberRole): OrganizationSummary {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    role,
    memberCount: record._count.members,
    createdAt: record.createdAt,
  };
}

function toMember(record: MemberRecord): Member {
  return {
    userId: record.user.id,
    name: record.user.name,
    email: record.user.email,
    role: record.role,
    joinedAt: record.createdAt,
  };
}

const forbidden = (message: string) => new AppError(403, 'FORBIDDEN', message);
const memberNotFound = () => new AppError(404, 'MEMBER_NOT_FOUND', 'Member not found');

// Role rules, in one place so they are easy to test and to explain:
// - OWNER: everything. There is exactly one, the creator; the role is never assigned,
//   changed or removed through the API (ownership transfer is out of V1 scope).
// - ADMIN: renames the organization, adds MEMBERs, removes MEMBERs.
// - MEMBER: read only.
// - Nobody changes their own role; anyone except the OWNER can leave.
function canManage(actorRole: MemberRole, targetRole: MemberRole): boolean {
  if (targetRole === 'OWNER') return false;
  if (actorRole === 'OWNER') return true;
  return actorRole === 'ADMIN' && targetRole === 'MEMBER';
}

export const organizationService = {
  async listForUser(userId: string): Promise<OrganizationSummary[]> {
    const memberships = await organizationRepository.findManyForUser(userId);
    return memberships.map((membership) => toSummary(membership.organization, membership.role));
  },

  async create(userId: string, name: string): Promise<OrganizationSummary> {
    const record = await organizationRepository.create({
      name,
      slug: slugify(name),
      ownerId: userId,
    });
    return toSummary(record, 'OWNER');
  },

  async get(organizationId: string, actor: Actor): Promise<OrganizationSummary> {
    const record = await organizationRepository.findById(organizationId);
    // The middleware already proved membership; a missing row here means a race with a delete.
    if (!record) throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
    return toSummary(record, actor.role);
  },

  async rename(organizationId: string, actor: Actor, name: string): Promise<OrganizationSummary> {
    const record = await organizationRepository.update(organizationId, { name });
    return toSummary(record, actor.role);
  },

  async delete(organizationId: string): Promise<void> {
    await organizationRepository.delete(organizationId);
  },

  async listMembers(organizationId: string): Promise<Member[]> {
    const records = await organizationRepository.listMembers(organizationId);
    return records.map(toMember);
  },

  // Adds an existing account by email (no invitation emails in V1).
  async addMember(
    organizationId: string,
    actor: Actor,
    input: { email: string; role: AssignableRole },
  ): Promise<Member> {
    if (!canManage(actor.role, input.role)) {
      throw forbidden('Only the owner can grant the admin role');
    }

    const user = await userRepository.findByEmail(input.email);
    if (!user) {
      // Known trade-off: an admin can learn whether an email has a DevFlow account.
      // Acceptable here because only ADMIN/OWNER of a team reach this endpoint.
      throw new AppError(
        404,
        'USER_NOT_FOUND',
        'No account with this email. Ask them to sign up first.',
      );
    }

    if (await organizationRepository.findMembership(organizationId, user.id)) {
      throw new AppError(409, 'ALREADY_MEMBER', 'This user is already a member');
    }

    return toMember(await organizationRepository.addMember(organizationId, user.id, input.role));
  },

  async changeRole(
    organizationId: string,
    actor: Actor,
    targetUserId: string,
    role: AssignableRole,
  ): Promise<Member> {
    if (targetUserId === actor.userId) throw forbidden('You cannot change your own role');

    const target = await organizationRepository.findMember(organizationId, targetUserId);
    if (!target) throw memberNotFound();

    if (!canManage(actor.role, target.role) || !canManage(actor.role, role)) {
      throw forbidden('Only the owner can change roles');
    }

    return toMember(
      await organizationRepository.updateMemberRole(organizationId, targetUserId, role),
    );
  },

  // Removing yourself is "leaving": allowed for everyone except the OWNER.
  async removeMember(organizationId: string, actor: Actor, targetUserId: string): Promise<void> {
    if (targetUserId === actor.userId) {
      if (actor.role === 'OWNER') {
        throw forbidden('The owner cannot leave the organization');
      }
      await organizationRepository.removeMember(organizationId, targetUserId);
      return;
    }

    const target = await organizationRepository.findMember(organizationId, targetUserId);
    if (!target) throw memberNotFound();

    if (!canManage(actor.role, target.role)) {
      throw forbidden(
        target.role === 'OWNER'
          ? 'The owner cannot be removed'
          : 'Only the owner can remove an admin',
      );
    }

    await organizationRepository.removeMember(organizationId, targetUserId);
  },
};
