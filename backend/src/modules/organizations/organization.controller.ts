import type { Request, Response } from 'express';
import { AppError } from '../../errors/app-error';
import type {
  AddMemberInput,
  CreateOrganizationInput,
  UpdateMemberRoleInput,
  UpdateOrganizationInput,
} from './organization.schemas';
import { organizationService } from './organization.service';

// Everything the service needs about the caller, taken from what the middlewares verified.
function actorOf(req: Request) {
  if (!req.userId || !req.membership) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Missing access token');
  }
  return {
    organizationId: req.membership.organizationId,
    actor: { userId: req.userId, role: req.membership.role },
  };
}

function userIdOf(req: Request): string {
  if (!req.userId) throw new AppError(401, 'UNAUTHENTICATED', 'Missing access token');
  return req.userId;
}

export async function listOrganizations(req: Request, res: Response): Promise<void> {
  const organizations = await organizationService.listForUser(userIdOf(req));
  res.status(200).json({ organizations });
}

export async function createOrganization(req: Request, res: Response): Promise<void> {
  const { name } = req.body as CreateOrganizationInput;
  const organization = await organizationService.create(userIdOf(req), name);
  res.status(201).json({ organization });
}

export async function getOrganization(req: Request, res: Response): Promise<void> {
  const { organizationId, actor } = actorOf(req);
  const organization = await organizationService.get(organizationId, actor);
  res.status(200).json({ organization });
}

export async function updateOrganization(req: Request, res: Response): Promise<void> {
  const { organizationId, actor } = actorOf(req);
  const { name } = req.body as UpdateOrganizationInput;
  const organization = await organizationService.rename(organizationId, actor, name);
  res.status(200).json({ organization });
}

export async function deleteOrganization(req: Request, res: Response): Promise<void> {
  const { organizationId } = actorOf(req);
  await organizationService.delete(organizationId);
  res.status(204).end();
}

export async function listMembers(req: Request, res: Response): Promise<void> {
  const { organizationId } = actorOf(req);
  const members = await organizationService.listMembers(organizationId);
  res.status(200).json({ members });
}

export async function addMember(req: Request, res: Response): Promise<void> {
  const { organizationId, actor } = actorOf(req);
  const member = await organizationService.addMember(
    organizationId,
    actor,
    req.body as AddMemberInput,
  );
  res.status(201).json({ member });
}

export async function updateMemberRole(req: Request, res: Response): Promise<void> {
  const { organizationId, actor } = actorOf(req);
  const { role } = req.body as UpdateMemberRoleInput;
  const member = await organizationService.changeRole(
    organizationId,
    actor,
    req.params['userId'] as string,
    role,
  );
  res.status(200).json({ member });
}

export async function removeMember(req: Request, res: Response): Promise<void> {
  const { organizationId, actor } = actorOf(req);
  await organizationService.removeMember(organizationId, actor, req.params['userId'] as string);
  res.status(204).end();
}
