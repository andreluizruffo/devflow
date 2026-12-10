import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { App } from '../App';
import { AuthProvider } from '../features/auth/AuthProvider';

// Shared test helpers: a fake API keyed by "METHOD /path" and a full App render.

export const demoUser = {
  id: 'user-1',
  name: 'Ana Souza',
  email: 'ana@example.com',
  organizations: [{ id: 'org-1', name: 'Ana Studio', slug: 'ana-studio', role: 'OWNER' }],
};

export const demoOrganization = {
  id: 'org-1',
  name: 'Ana Studio',
  slug: 'ana-studio',
  role: 'OWNER',
  memberCount: 2,
  createdAt: '2026-11-25T00:00:00.000Z',
};

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const noContent = () => new Response(null, { status: 204 });

export const noSession = () =>
  json(401, { error: { code: 'INVALID_REFRESH_TOKEN', message: 'Session expired' } });

export const activeSession = () => json(200, { accessToken: 'token', user: demoUser });

type RouteHandler = (init?: RequestInit) => Response;

// Any request without a handler fails the test, so no call goes unnoticed.
export function mockApi(routes: Record<string, RouteHandler>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${String(input)}`;
    const handler = routes[key];
    if (!handler) throw new Error(`Unexpected request: ${key}`);
    return handler(init);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export function renderApp(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
