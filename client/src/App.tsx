import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Switch, Route } from 'wouter';
import { Toaster } from '@/components/ui/toaster';
import { AdminAuthProvider } from '@/contexts/AdminAuthContext';
import ProtectedRoute from '@/components/auth/ProtectedRoute';

// Admin Pages
import AdminDashboard from "@/pages/admin/dashboard";
import AdminConversations from "@/pages/admin/conversations";
import AdminUsers from "@/pages/admin/users";
import AdminSessions from "@/pages/admin/sessions";
import AdminAllowlists from "@/pages/admin/allowlists";
import AdminAgenda from "@/pages/admin/agenda";
import AdminAdminUsers from "@/pages/admin/admin-users";
import TestingPage from "@/pages/admin/testing";
import SystemTest from "@/pages/admin/SystemTest";
import AdminAnalytics from "@/pages/admin/analytics";
import AdminSettings from "@/pages/admin/settings";
import AdminSupport from "@/pages/admin/support";
import AdminActivity from "@/pages/admin/activity";

// User Pages
import UserPortal from "@/pages/user/portal";
import UserPortalV2 from "@/pages/user/portal-v2";
import UserRegistration from "@/pages/user/register";
import NotFound from "@/pages/not-found";

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Wrapper components for protected routes
const ProtectedAdminDashboard = () => (
  <ProtectedRoute>
    <AdminDashboard />
  </ProtectedRoute>
);

const ProtectedAdminConversations = () => (
  <ProtectedRoute>
    <AdminConversations />
  </ProtectedRoute>
);

const ProtectedAdminUsers = () => (
  <ProtectedRoute>
    <AdminUsers />
  </ProtectedRoute>
);

const ProtectedAdminSessions = () => (
  <ProtectedRoute>
    <AdminSessions />
  </ProtectedRoute>
);

const ProtectedAdminAllowlists = () => (
  <ProtectedRoute>
    <AdminAllowlists />
  </ProtectedRoute>
);

const ProtectedAdminAgenda = () => (
  <ProtectedRoute>
    <AdminAgenda />
  </ProtectedRoute>
);

const ProtectedAdminAdminUsers = () => (
  <ProtectedRoute>
    <AdminAdminUsers />
  </ProtectedRoute>
);

const ProtectedTestingPage = () => (
  <ProtectedRoute>
    <TestingPage />
  </ProtectedRoute>
);

const ProtectedSystemTest = () => (
  <ProtectedRoute>
    <SystemTest />
  </ProtectedRoute>
);

const ProtectedAdminAnalytics = () => (
  <ProtectedRoute>
    <AdminAnalytics />
  </ProtectedRoute>
);

const ProtectedAdminSettings = () => (
  <ProtectedRoute>
    <AdminSettings />
  </ProtectedRoute>
);

const ProtectedAdminSupport = () => (
  <ProtectedRoute>
    <AdminSupport />
  </ProtectedRoute>
);

const ProtectedAdminActivity = () => (
  <ProtectedRoute>
    <AdminActivity />
  </ProtectedRoute>
);

function Router() {
  return (
    <Switch>
      {/* Admin Routes - Protected */}
      <Route path="/admin" component={ProtectedAdminDashboard} />
      <Route path="/admin/dashboard" component={ProtectedAdminDashboard} />
      <Route path="/admin/support" component={ProtectedAdminSupport} />
      <Route path="/admin/conversations" component={ProtectedAdminConversations} />
      <Route path="/admin/users" component={ProtectedAdminUsers} />
      <Route path="/admin/sessions" component={ProtectedAdminSessions} />
      <Route path="/admin/allowlists" component={ProtectedAdminAllowlists} />
      <Route path="/admin/agenda" component={ProtectedAdminAgenda} />
      <Route path="/admin/admin-users" component={ProtectedAdminAdminUsers} />
      <Route path="/admin/testing" component={ProtectedTestingPage} />
      <Route path="/admin/system-test" component={ProtectedSystemTest} />
      <Route path="/admin/analytics" component={ProtectedAdminAnalytics} />
      <Route path="/admin/settings" component={ProtectedAdminSettings} />
      <Route path="/admin/activity" component={ProtectedAdminActivity} />

      
      {/* Standalone Testing UI */}
      <Route path="/test" component={TestingPage} />
      
      {/* User Registration */}
      <Route path="/register" component={UserRegistration} />
      
      {/* User Portal */}
      <Route path="/u/:uuid" component={UserPortal} />
      
      {/* User Portal V2 */}
      <Route path="/v2/:uuid" component={UserPortalV2} />
      
      {/* Default redirect to registration */}
      <Route path="/" component={UserRegistration} />
      
      {/* Fallback to 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AdminAuthProvider>
        <Router />
        <Toaster />
      </AdminAuthProvider>
    </QueryClientProvider>
  );
}

export default App;
