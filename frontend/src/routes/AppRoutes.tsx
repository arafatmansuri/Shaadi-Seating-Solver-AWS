import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthLayout } from '@/layouts/AuthLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SignupPage } from '@/pages/auth/SignupPage';
import { CheckInPage } from '@/pages/dashboard/CheckInPage';
import { ConstraintsPage } from '@/pages/dashboard/ConstraintsPage';
import { EventsPage } from '@/pages/dashboard/EventsPage';
import { FamiliesPage } from '@/pages/dashboard/FamiliesPage';
import { GuestsPage } from '@/pages/dashboard/GuestsPage';
import { OptimizationResultsPage } from '@/pages/dashboard/OptimizationResultsPage';
import { OverviewPage } from '@/pages/dashboard/OverviewPage';
import { ProfilePage } from '@/pages/dashboard/ProfilePage';
import { ReportsPage } from '@/pages/dashboard/ReportsPage';
import { RsvpPage } from '@/pages/dashboard/RsvpPage';
import { SeatingPlannerPage } from '@/pages/dashboard/SeatingPlannerPage';
import { SettingsPage } from '@/pages/dashboard/SettingsPage';
import { VenueLayoutPage } from '@/pages/dashboard/VenueLayoutPage';
import { LandingPage } from '@/pages/public/LandingPage';
import {
  DemoPage,
  FeaturesPage,
  HowItWorksPage,
  PricingPage,
} from '@/pages/public/MarketingPages';
import { NotFoundPage } from '@/pages/public/NotFoundPage';
import { TableFinderPage } from '@/pages/public/TableFinderPage';
import { useAuthStore } from '@/store/useAuthStore';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public marketing & guest lookup routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="/table-finder" element={<TableFinderPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Authentication routes */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      {/* Protected planner dashboard routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="guests" element={<GuestsPage />} />
        <Route path="families" element={<FamiliesPage />} />
        <Route path="seating" element={<SeatingPlannerPage />} />
        <Route path="venue" element={<VenueLayoutPage />} />
        <Route path="constraints" element={<ConstraintsPage />} />
        <Route path="optimization" element={<OptimizationResultsPage />} />
        <Route path="rsvp" element={<RsvpPage />} />
        <Route path="check-in" element={<CheckInPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
    </Routes>
  );
}
