import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import AdminLayout from "./components/AdminLayout";
import { useAuth } from "./_core/hooks/useAuth";
import { Loader2 } from "lucide-react";

// Admin pages
import AdminDashboard from "./pages/admin/Dashboard";
import AdminSponsors from "./pages/admin/Sponsors";
import AdminSponsorDetail from "./pages/admin/SponsorDetail";
import AdminPresets from "./pages/admin/Presets";
import AdminEventSettings from "./pages/admin/EventSettings";
import AdminPipelineStages from "./pages/admin/PipelineStages";
import AdminVenueMap from "./pages/admin/VenueMap";
import AdminResources from "./pages/admin/Resources";
import AdminUsers from "./pages/admin/Users";
import AdminActivityLog from "./pages/admin/ActivityLog";
import AdminMasterGrid from "./pages/admin/MasterGrid";

// Sponsor pages
import SponsorDashboard from "./pages/sponsor/Dashboard";
import SponsorVenueMap from "./pages/sponsor/VenueMap";
import SponsorLogin from "./pages/SponsorLogin";

// Stable wrapped admin pages — defined OUTSIDE any component so React never
// treats them as new component types on re-render. Inline arrow functions
// inside <Route> cause unmount/remount on every render, which is the root
// cause of the hover flicker (sidebar re-renders mid-hover, losing hover state).
const AdminDashboardPage = () => <AdminLayout><AdminDashboard /></AdminLayout>;
const AdminSponsorsPage = () => <AdminLayout><AdminSponsors /></AdminLayout>;
const AdminSponsorDetailPage = () => <AdminLayout noPad><AdminSponsorDetail /></AdminLayout>;
const AdminPresetsPage = () => <AdminLayout><AdminPresets /></AdminLayout>;
const AdminEventSettingsPage = () => <AdminLayout><AdminEventSettings /></AdminLayout>;
const AdminPipelineStagesPage = () => <AdminLayout><AdminPipelineStages /></AdminLayout>;
const AdminVenueMapPage = () => <AdminLayout><AdminVenueMap /></AdminLayout>;
const AdminResourcesPage = () => <AdminLayout><AdminResources /></AdminLayout>;
const AdminUsersPage = () => <AdminLayout><AdminUsers /></AdminLayout>;
const AdminActivityLogPage = () => <AdminLayout><AdminActivityLog /></AdminLayout>;
const AdminMasterGridPage = () => <AdminLayout><AdminMasterGrid /></AdminLayout>;

function AuthGate({ children }: { children: React.ReactNode }) {
  const { loading, isAuthenticated } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!isAuthenticated) {
    // /sponsor-login is public — don't redirect
    if (window.location.pathname === "/sponsor-login") return <>{children}</>;
    // Default: redirect to sponsor login page (sponsors use email+password)
    window.location.href = "/sponsor-login";
    return null;
  }
  return <>{children}</>;
}

function AdminRouter() {
  return (
    <Switch>
      <Route path="/" component={AdminDashboardPage} />
      <Route path="/sponsors" component={AdminSponsorsPage} />
      <Route path="/sponsors/:id" component={AdminSponsorDetailPage} />
      <Route path="/presets" component={AdminPresetsPage} />
      <Route path="/event-settings" component={AdminEventSettingsPage} />
      <Route path="/pipeline" component={AdminPipelineStagesPage} />
      <Route path="/venue" component={AdminVenueMapPage} />
      <Route path="/resources" component={AdminResourcesPage} />
      <Route path="/users" component={AdminUsersPage} />
      <Route path="/activity" component={AdminActivityLogPage} />
      <Route path="/master-grid" component={AdminMasterGridPage} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

const SponsorDashboardPage = () => <SponsorDashboard />;
const SponsorVenueMapPage = () => <SponsorVenueMap />;
function SponsorRouter() {
  return (
    <Switch>
      <Route path="/" component={SponsorDashboardPage} />
      <Route path="/venue" component={SponsorVenueMapPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function Router() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  // Sponsor login page — always accessible
  if (window.location.pathname === "/sponsor-login") {
    return <SponsorLogin />;
  }
  // Sponsor users (role="user") go directly to their dashboard
  if (user?.role === "user") {
    return <SponsorRouter />;
  }
  return <AdminRouter />;
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <AuthGate>
            <Router />
          </AuthGate>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
