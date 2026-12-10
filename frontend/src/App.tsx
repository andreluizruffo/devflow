import { Navigate, Route, Routes } from 'react-router';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { GuestRoute, ProtectedRoute } from './features/auth/route-guards';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { NewOrganizationPage } from './features/organizations/NewOrganizationPage';
import { OrganizationPage } from './features/organizations/OrganizationPage';
import { OrganizationProvider } from './features/organizations/OrganizationProvider';

export function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Organizations are only fetched once the user is authenticated. */}
      <Route element={<ProtectedRoute />}>
        <Route
          element={
            <OrganizationProvider>
              <AppLayout />
            </OrganizationProvider>
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/organization" element={<OrganizationPage />} />
          <Route path="/organizations/new" element={<NewOrganizationPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
