import { useMutation } from '@tanstack/react-query';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../features/auth/use-auth';
import { useOrganization } from '../features/organizations/use-organization';
import { Button } from './Button';
import { SelectField } from './SelectField';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium transition ${
    isActive ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
  }`;

// Shell of every protected page: brand, navigation, organization switcher and logout.
export function AppLayout() {
  const { user, logout } = useAuth();
  const { organizations, current, selectOrganization } = useOrganization();
  const navigate = useNavigate();
  const logoutMutation = useMutation({
    mutationFn: logout,
    onSettled: () => navigate('/login', { replace: true }),
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
          <span className="text-lg font-semibold tracking-tight text-indigo-400">DevFlow</span>

          <nav aria-label="Main" className="flex items-center gap-1">
            <NavLink to="/" end className={navLinkClass}>
              Dashboard
            </NavLink>
            <NavLink to="/organization" className={navLinkClass}>
              Members
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {current && (
              <SelectField
                label="Switch organization"
                hideLabel
                value={current.id}
                onChange={(event) => selectOrganization(event.target.value)}
                className="w-48 py-1.5 text-sm"
              >
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name}
                  </option>
                ))}
              </SelectField>
            )}
            <span className="hidden text-sm text-slate-400 md:inline">{user?.email}</span>
            <Button
              variant="secondary"
              loading={logoutMutation.isPending}
              onClick={() => logoutMutation.mutate()}
            >
              Log out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <Outlet />
      </main>
    </div>
  );
}
