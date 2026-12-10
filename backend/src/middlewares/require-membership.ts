import type { RequestHandler } from 'express';
import { AppError } from '../errors/app-error';
import type { MemberRole } from '../generated/prisma/enums';
import { organizationRepository } from '../modules/organizations/organization.repository';

// The heart of multi-tenancy. The organization id in the URL is only an address: this
// middleware checks, in the database, that the authenticated user really belongs to it.
// - Not a member → 404, the same answer as for an id that does not exist, so a user can
//   never discover which organizations exist.
// - Member without one of the allowed roles → 403.
// Later modules (clients, projects, tasks) read req.membership.organizationId and never
// the raw URL parameter, so every query is scoped to an organization the user belongs to.
export function requireMembership(...allowedRoles: MemberRole[]): RequestHandler {
  return async (req, _res, next) => {
    try {
      const organizationId = req.params['organizationId'];
      if (!req.userId || typeof organizationId !== 'string') {
        throw new AppError(401, 'UNAUTHENTICATED', 'Missing access token');
      }

      const membership = await organizationRepository.findMembership(organizationId, req.userId);
      if (!membership) {
        throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
      }

      if (allowedRoles.length > 0 && !allowedRoles.includes(membership.role)) {
        throw new AppError(403, 'FORBIDDEN', 'Your role does not allow this action');
      }

      req.membership = { organizationId, role: membership.role };
      next();
    } catch (error) {
      next(error);
    }
  };
}
