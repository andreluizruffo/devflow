import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { resetDatabase } from './helpers/db';

const app = createApp();

type Account = { token: string; userId: string; organizationId: string; email: string };

// Signs up a user, who becomes OWNER of a brand-new organization.
async function signUp(name: string, organizationName: string): Promise<Account> {
  const email = `${name.toLowerCase()}@example.com`;
  const response = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password: 'correct-horse-battery', organizationName });
  expect(response.status).toBe(201);
  return {
    token: response.body.accessToken,
    userId: response.body.user.id,
    organizationId: response.body.user.organizations[0].id,
    email,
  };
}

const auth = (account: Account) => ({ Authorization: `Bearer ${account.token}` });

async function addMember(org: Account, user: Account, role: 'ADMIN' | 'MEMBER') {
  const response = await request(app)
    .post(`/api/organizations/${org.organizationId}/members`)
    .set(auth(org))
    .send({ email: user.email, role });
  expect(response.status).toBe(201);
}

// Two independent organizations: Ana owns A, Bruno owns B.
let ana: Account;
let bruno: Account;

beforeEach(async () => {
  await resetDatabase();
  ana = await signUp('Ana', 'Org A');
  bruno = await signUp('Bruno', 'Org B');
});

afterAll(async () => {
  await resetDatabase();
  await prisma.$disconnect();
});

describe('cross-organization isolation', () => {
  it('lists only the organizations the user belongs to', async () => {
    const response = await request(app).get('/api/organizations').set(auth(ana));

    expect(response.status).toBe(200);
    expect(response.body.organizations).toEqual([
      expect.objectContaining({
        id: ana.organizationId,
        name: 'Org A',
        role: 'OWNER',
        memberCount: 1,
      }),
    ]);
  });

  it('answers 404 (not 403) when a user touches an organization they do not belong to', async () => {
    const orgB = `/api/organizations/${bruno.organizationId}`;
    const attempts = [
      request(app).get(orgB).set(auth(ana)),
      request(app).patch(orgB).set(auth(ana)).send({ name: 'Hijacked' }),
      request(app).delete(orgB).set(auth(ana)),
      request(app).get(`${orgB}/members`).set(auth(ana)),
      request(app).post(`${orgB}/members`).set(auth(ana)).send({ email: ana.email }),
      request(app).patch(`${orgB}/members/${bruno.userId}`).set(auth(ana)).send({ role: 'MEMBER' }),
      request(app).delete(`${orgB}/members/${bruno.userId}`).set(auth(ana)),
    ];

    for (const response of await Promise.all(attempts)) {
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('ORGANIZATION_NOT_FOUND');
    }

    // Nothing changed on Bruno's side.
    const orgBState = await prisma.organization.findUniqueOrThrow({
      where: { id: bruno.organizationId },
      include: { members: true },
    });
    expect(orgBState.name).toBe('Org B');
    expect(orgBState.members).toHaveLength(1);
  });

  it('gives the same 404 for an organization that does not exist', async () => {
    const response = await request(app)
      .get('/api/organizations/00000000-0000-4000-8000-000000000000')
      .set(auth(ana));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ORGANIZATION_NOT_FOUND');
  });

  it('rejects a malformed organization id with 400 before touching the database', async () => {
    const response = await request(app).get('/api/organizations/not-a-uuid').set(auth(ana));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires authentication on every organization route', async () => {
    const response = await request(app).get('/api/organizations');
    expect(response.status).toBe(401);
  });
});

describe('organizations', () => {
  it('creates a second organization with the creator as OWNER', async () => {
    const created = await request(app)
      .post('/api/organizations')
      .set(auth(ana))
      .send({ name: '  Side Project  ' });

    expect(created.status).toBe(201);
    expect(created.body.organization).toMatchObject({
      name: 'Side Project',
      role: 'OWNER',
      memberCount: 1,
    });
    expect(created.body.organization.slug).toMatch(/^side-project-[0-9a-f]{6}$/);

    const list = await request(app).get('/api/organizations').set(auth(ana));
    expect(list.body.organizations).toHaveLength(2);
  });

  it('lets OWNER and ADMIN rename, but not MEMBER', async () => {
    const carla = await signUp('Carla', 'Carla Org');
    const dani = await signUp('Dani', 'Dani Org');
    await addMember(ana, carla, 'ADMIN');
    await addMember(ana, dani, 'MEMBER');
    const url = `/api/organizations/${ana.organizationId}`;

    const byAdmin = await request(app)
      .patch(url)
      .set(auth(carla))
      .send({ name: 'Renamed by admin' });
    expect(byAdmin.status).toBe(200);
    expect(byAdmin.body.organization).toMatchObject({ name: 'Renamed by admin', role: 'ADMIN' });

    const byMember = await request(app).patch(url).set(auth(dani)).send({ name: 'Nope' });
    expect(byMember.status).toBe(403);
    expect(byMember.body.error.code).toBe('FORBIDDEN');
  });

  it('only the OWNER can delete the organization, and the delete cascades', async () => {
    const carla = await signUp('Carla', 'Carla Org');
    await addMember(ana, carla, 'ADMIN');
    const url = `/api/organizations/${ana.organizationId}`;

    expect((await request(app).delete(url).set(auth(carla))).status).toBe(403);

    const byOwner = await request(app).delete(url).set(auth(ana));
    expect(byOwner.status).toBe(204);

    expect(await prisma.organization.findUnique({ where: { id: ana.organizationId } })).toBeNull();
    expect(
      await prisma.organizationMember.count({ where: { organizationId: ana.organizationId } }),
    ).toBe(0);
    // Carla's own organization is untouched.
    expect(
      await prisma.organization.findUnique({ where: { id: carla.organizationId } }),
    ).not.toBeNull();
  });
});

describe('members', () => {
  it('adds an existing account by email and lists members in join order', async () => {
    const carla = await signUp('Carla', 'Carla Org');
    const added = await request(app)
      .post(`/api/organizations/${ana.organizationId}/members`)
      .set(auth(ana))
      .send({ email: 'CARLA@example.com ' }); // normalized like at sign-up

    expect(added.status).toBe(201);
    expect(added.body.member).toMatchObject({
      userId: carla.userId,
      email: carla.email,
      role: 'MEMBER',
    });

    const list = await request(app)
      .get(`/api/organizations/${ana.organizationId}/members`)
      .set(auth(carla));
    expect(list.status).toBe(200);
    expect(
      list.body.members.map((m: { email: string; role: string }) => [m.email, m.role]),
    ).toEqual([
      [ana.email, 'OWNER'],
      [carla.email, 'MEMBER'],
    ]);
    expect(JSON.stringify(list.body)).not.toContain('passwordHash');
  });

  it('returns 404 for an email without an account and 409 for someone already in', async () => {
    const url = `/api/organizations/${ana.organizationId}/members`;

    const unknown = await request(app)
      .post(url)
      .set(auth(ana))
      .send({ email: 'ghost@example.com' });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('USER_NOT_FOUND');

    const duplicate = await request(app).post(url).set(auth(ana)).send({ email: ana.email });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('ALREADY_MEMBER');
  });

  it('never accepts OWNER as a role in the body', async () => {
    const carla = await signUp('Carla', 'Carla Org');
    const response = await request(app)
      .post(`/api/organizations/${ana.organizationId}/members`)
      .set(auth(ana))
      .send({ email: carla.email, role: 'OWNER' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('ADMIN can add and remove MEMBERs but cannot grant or remove ADMIN', async () => {
    const carla = await signUp('Carla', 'Carla Org');
    const dani = await signUp('Dani', 'Dani Org');
    const erik = await signUp('Erik', 'Erik Org');
    await addMember(ana, carla, 'ADMIN');
    const base = `/api/organizations/${ana.organizationId}/members`;

    const addMemberByAdmin = await request(app)
      .post(base)
      .set(auth(carla))
      .send({ email: dani.email });
    expect(addMemberByAdmin.status).toBe(201);

    const addAdminByAdmin = await request(app)
      .post(base)
      .set(auth(carla))
      .send({ email: erik.email, role: 'ADMIN' });
    expect(addAdminByAdmin.status).toBe(403);

    const removeMemberByAdmin = await request(app)
      .delete(`${base}/${dani.userId}`)
      .set(auth(carla));
    expect(removeMemberByAdmin.status).toBe(204);

    await addMember(ana, erik, 'ADMIN');
    const removeAdminByAdmin = await request(app).delete(`${base}/${erik.userId}`).set(auth(carla));
    expect(removeAdminByAdmin.status).toBe(403);

    const changeRoleByAdmin = await request(app)
      .patch(`${base}/${erik.userId}`)
      .set(auth(carla))
      .send({ role: 'MEMBER' });
    expect(changeRoleByAdmin.status).toBe(403);
  });

  it('MEMBER cannot add or remove anyone', async () => {
    const carla = await signUp('Carla', 'Carla Org');
    const dani = await signUp('Dani', 'Dani Org');
    await addMember(ana, carla, 'MEMBER');
    const base = `/api/organizations/${ana.organizationId}/members`;

    expect(
      (await request(app).post(base).set(auth(carla)).send({ email: dani.email })).status,
    ).toBe(403);
    expect((await request(app).delete(`${base}/${ana.userId}`).set(auth(carla))).status).toBe(403);
  });

  it('OWNER promotes and demotes between ADMIN and MEMBER', async () => {
    const carla = await signUp('Carla', 'Carla Org');
    await addMember(ana, carla, 'MEMBER');
    const url = `/api/organizations/${ana.organizationId}/members/${carla.userId}`;

    const promoted = await request(app).patch(url).set(auth(ana)).send({ role: 'ADMIN' });
    expect(promoted.status).toBe(200);
    expect(promoted.body.member.role).toBe('ADMIN');

    const demoted = await request(app).patch(url).set(auth(ana)).send({ role: 'MEMBER' });
    expect(demoted.body.member.role).toBe('MEMBER');
  });

  it('protects the OWNER: cannot be demoted, removed, or leave', async () => {
    const carla = await signUp('Carla', 'Carla Org');
    await addMember(ana, carla, 'ADMIN');
    const ownerUrl = `/api/organizations/${ana.organizationId}/members/${ana.userId}`;

    const demote = await request(app).patch(ownerUrl).set(auth(ana)).send({ role: 'MEMBER' });
    expect(demote.status).toBe(403); // also "cannot change your own role"

    const removeByAdmin = await request(app).delete(ownerUrl).set(auth(carla));
    expect(removeByAdmin.status).toBe(403);

    const leave = await request(app).delete(ownerUrl).set(auth(ana));
    expect(leave.status).toBe(403);

    const membership = await prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId: ana.organizationId, userId: ana.userId } },
    });
    expect(membership?.role).toBe('OWNER');
  });

  it('a non-owner can leave, and loses access immediately', async () => {
    const carla = await signUp('Carla', 'Carla Org');
    await addMember(ana, carla, 'MEMBER');

    const leave = await request(app)
      .delete(`/api/organizations/${ana.organizationId}/members/${carla.userId}`)
      .set(auth(carla));
    expect(leave.status).toBe(204);

    const afterwards = await request(app)
      .get(`/api/organizations/${ana.organizationId}`)
      .set(auth(carla));
    expect(afterwards.status).toBe(404);
  });

  it('returns 404 when the target user is not a member', async () => {
    const response = await request(app)
      .delete(`/api/organizations/${ana.organizationId}/members/${bruno.userId}`)
      .set(auth(ana));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('MEMBER_NOT_FOUND');
  });
});
