import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../../lib/api';
import {
  activeSession,
  demoOrganization,
  json,
  mockApi,
  noContent,
  renderApp,
} from '../../test/render-app';

const members = [
  { userId: 'user-1', name: 'Ana Souza', email: 'ana@example.com', role: 'OWNER', joinedAt: '' },
  {
    userId: 'user-2',
    name: 'Carla Lima',
    email: 'carla@example.com',
    role: 'MEMBER',
    joinedAt: '',
  },
];

const otherOrganization = {
  ...demoOrganization,
  id: 'org-2',
  name: 'Northwind Agency',
  slug: 'northwind',
  role: 'MEMBER',
};

function mockOrganizationPage(role: 'OWNER' | 'ADMIN' | 'MEMBER') {
  return mockApi({
    'POST /api/auth/refresh': activeSession,
    'GET /api/organizations': () => json(200, { organizations: [{ ...demoOrganization, role }] }),
    'GET /api/organizations/org-1/members': () => json(200, { members }),
    'POST /api/organizations/org-1/members': (init) =>
      json(201, {
        member: {
          userId: 'user-3',
          name: 'New Person',
          email: JSON.parse(String(init?.body)).email,
          role: 'MEMBER',
          joinedAt: '',
        },
      }),
    'DELETE /api/organizations/org-1/members/user-2': noContent,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setAccessToken(null);
  window.localStorage.clear();
});

describe('organization members page', () => {
  it('lets the owner add a member by email', async () => {
    const fetchMock = mockOrganizationPage('OWNER');
    renderApp('/organization');

    expect(await screen.findByRole('heading', { name: 'Ana Studio' })).toBeInTheDocument();
    expect(await screen.findByText('carla@example.com')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Email of an existing account'), 'new@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Add member' }));

    const call = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === '/api/organizations/org-1/members' && init?.method === 'POST',
    );
    expect(call).toBeDefined();
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({
      email: 'new@example.com',
      role: 'MEMBER',
    });
  });

  it('asks for confirmation before removing a member', async () => {
    const fetchMock = mockOrganizationPage('OWNER');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderApp('/organization');

    const row = await screen.findByRole('listitem', { name: 'Carla Lima' });
    await userEvent.click(within(row).getByRole('button', { name: 'Remove' }));

    expect(window.confirm).toHaveBeenCalledWith('Remove Carla Lima from Ana Studio?');
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url) === '/api/organizations/org-1/members/user-2' && init?.method === 'DELETE',
      ),
    ).toBe(true);
  });

  it('shows a read-only list to a plain member', async () => {
    mockOrganizationPage('MEMBER');
    renderApp('/organization');

    expect(await screen.findByText('carla@example.com')).toBeInTheDocument();
    expect(screen.queryByLabelText('Email of an existing account')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
  });

  it('switches the current organization from the header and remembers it', async () => {
    mockApi({
      'POST /api/auth/refresh': activeSession,
      'GET /api/organizations': () =>
        json(200, { organizations: [demoOrganization, otherOrganization] }),
    });
    renderApp('/');

    expect(await screen.findByText('You are owner · 2 members')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Switch organization'), 'org-2');

    expect(await screen.findByRole('heading', { name: 'Northwind Agency' })).toBeInTheDocument();
    expect(screen.getByText('You are member · 2 members')).toBeInTheDocument();
    expect(window.localStorage.getItem('devflow.organizationId')).toBe('org-2');
  });
});
