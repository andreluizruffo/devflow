import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { requireMembership } from '../../middlewares/require-membership';
import { validateBody, validateParams } from '../../middlewares/validate';
import {
  addMember,
  createOrganization,
  deleteOrganization,
  getOrganization,
  listMembers,
  listOrganizations,
  removeMember,
  updateMemberRole,
  updateOrganization,
} from './organization.controller';
import {
  addMemberSchema,
  createOrganizationSchema,
  memberParams,
  organizationIdParams,
  updateMemberRoleSchema,
  updateOrganizationSchema,
} from './organization.schemas';

export const organizationRouter = Router();

// Every route needs a logged-in user.
organizationRouter.use(authenticate);

organizationRouter.get('/', listOrganizations);
organizationRouter.post('/', validateBody(createOrganizationSchema), createOrganization);

// Middleware order on "/:organizationId" routes: validate the id → prove membership (and
// role, when the action needs one) → validate the body → controller.
const org = '/:organizationId';
const member = `${org}/members/:userId`;

organizationRouter.get(
  org,
  validateParams(organizationIdParams),
  requireMembership(),
  getOrganization,
);
organizationRouter.patch(
  org,
  validateParams(organizationIdParams),
  requireMembership('OWNER', 'ADMIN'),
  validateBody(updateOrganizationSchema),
  updateOrganization,
);
organizationRouter.delete(
  org,
  validateParams(organizationIdParams),
  requireMembership('OWNER'),
  deleteOrganization,
);

organizationRouter.get(
  `${org}/members`,
  validateParams(organizationIdParams),
  requireMembership(),
  listMembers,
);
organizationRouter.post(
  `${org}/members`,
  validateParams(organizationIdParams),
  requireMembership('OWNER', 'ADMIN'),
  validateBody(addMemberSchema),
  addMember,
);
organizationRouter.patch(
  member,
  validateParams(memberParams),
  requireMembership('OWNER'),
  validateBody(updateMemberRoleSchema),
  updateMemberRole,
);
// Any member can call this: removing yourself is "leaving". The service decides the rest.
organizationRouter.delete(member, validateParams(memberParams), requireMembership(), removeMember);
