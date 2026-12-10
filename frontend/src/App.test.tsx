import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAccessToken } from './lib/api';
import {
  activeSession,
  demoOrganization,
  demoUser,
  json,
  mockApi,
  noSession,
  renderApp,
} from './test/render-app';

const organizationsList = () => json(200, { organizations: [demoOrganization] });

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(null);
  window.localStorage.clear();
});

describe('authentication flow', () => {
  it('sends a visitor without a session to the login page', async () => {
    mockApi({ 'POST /api/auth/refresh': noSession });
    renderApp('/');

    expect(await screen.findByRole('heading', { name: 'Log in to DevFlow' })).toBeInTheDocument();
  });

  it('restores the session from the refresh cookie and shows the dashboard', async () => {
    mockApi({
      'POST /api/auth/refresh': activeSession,
      'GET /api/organizations': organizationsList,
    });
    renderApp('/');

    expect(await screen.findByRole('heading', { name: 'Welcome, Ana' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Ana Studio' })).toBeInTheDocument();
    expect(screen.getByText('You are owner · 2 members')).toBeInTheDocument();
  });

  it('validates the login form without calling the API', async () => {
    const fetchMock = mockApi({ 'POST /api/auth/refresh': noSession });
    renderApp('/login');

    await userEvent.click(await screen.findByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1); // only the initial session check
  });

  it('logs in and opens the dashboard', async () => {
    mockApi({
      'POST /api/auth/refresh': noSession,
      'POST /api/auth/login': () => json(200, { accessToken: 'token', user: demoUser }),
      'GET /api/organizations': organizationsList,
    });
    renderApp('/login');

    await userEvent.type(await screen.findByLabelText('Email'), 'ana@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'correct-horse-battery');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Welcome, Ana' })).toBeInTheDocument();
  });

  it('shows the API message when the credentials are wrong', async () => {
    mockApi({
      'POST /api/auth/refresh': noSession,
      'POST /api/auth/login': () =>
        json(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } }),
    });
    renderApp('/login');

    await userEvent.type(await screen.findByLabelText('Email'), 'ana@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });
});
