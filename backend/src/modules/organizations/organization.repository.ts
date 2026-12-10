import type { MemberRole } from '../../generated/prisma/enums';
import { prisma } from '../../lib/prisma';

// Shape returned for every organization: what it is plus how the caller relates to it.
const organizationSelect = {
  id: true,
  name: true,
  slug: true,
  createdAt: true,
  _count: { select: { members: true } },
} as const;

const memberSelect = {
  role: true,
  createdAt: true,
  user: { select: { id: true, name: true, email: true } },
} as const;

export const organizationRepository = {
  findMembership(organizationId: string, userId: string) {
    return prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      select: { role: true },
    });
  },

  // Only organizations the user belongs to; the role comes from the membership row.
  findManyForUser(userId: string) {
    return prisma.organizationMember.findMany({
      where: { userId },
      select: { role: true, organization: { select: organizationSelect } },
      orderBy: { createdAt: 'asc' },
    });
  },

  findById(id: string) {
    return prisma.organization.findUnique({ where: { id }, select: organizationSelect });
  },

  // Organization and OWNER membership in one transaction.
  create(data: { name: string; slug: string; ownerId: string }) {
    return prisma.organization.create({
      data: {
        name: data.name,
        slug: data.slug,
        members: { create: { userId: data.ownerId, role: 'OWNER' } },
      },
      select: organizationSelect,
    });
  },

  update(id: string, data: { name: string }) {
    return prisma.organization.update({ where: { id }, data, select: organizationSelect });
  },

  // Cascades (see schema.prisma) remove members, clients, projects and tasks with it.
  delete(id: string) {
    return prisma.organization.delete({ where: { id } });
  },

  listMembers(organizationId: string) {
    return prisma.organizationMember.findMany({
      where: { organizationId },
      select: memberSelect,
      orderBy: { createdAt: 'asc' },
    });
  },

  findMember(organizationId: string, userId: string) {
    return prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      select: memberSelect,
    });
  },

  addMember(organizationId: string, userId: string, role: MemberRole) {
    return prisma.organizationMember.create({
      data: { organizationId, userId, role },
      select: memberSelect,
    });
  },

  updateMemberRole(organizationId: string, userId: string, role: MemberRole) {
    return prisma.organizationMember.update({
      where: { organizationId_userId: { organizationId, userId } },
      data: { role },
      select: memberSelect,
    });
  },

  removeMember(organizationId: string, userId: string) {
    return prisma.organizationMember.delete({
      where: { organizationId_userId: { organizationId, userId } },
    });
  },
};

export type OrganizationRecord = NonNullable<
  Awaited<ReturnType<typeof organizationRepository.findById>>
>;
export type MemberRecord = NonNullable<
  Awaited<ReturnType<typeof organizationRepository.findMember>>
>;
