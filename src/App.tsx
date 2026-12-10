import { lazy, Suspense, useEffect, useRef } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Typography,
} from "@mui/material";
import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { api } from "./api/api";
import { useAppSelector } from "./api/store";
import type { Resource } from "./api/types";
import {
  LoginPage,
  PasswordPage,
  ProtectedRoute,
  Unauthorized,
} from "./features/access/AuthPages";
import { AppShell, PermissionGuard, useWorkspace } from "./ui/Shell";
import { LoadingSkeleton } from "./ui/common";

const Dashboard = lazy(() =>
  import("./features/dashboard/Dashboard").then(({ Dashboard }) => ({
    default: Dashboard,
  })),
);
const fleetPages = () => import("./features/fleet/FleetPages");
const Profile = lazy(() =>
  fleetPages().then(({ Profile }) => ({ default: Profile })),
);
const RecordDetails = lazy(() =>
  fleetPages().then(({ RecordDetails }) => ({ default: RecordDetails })),
);
const ResourceList = lazy(() =>
  fleetPages().then(({ ResourceList }) => ({ default: ResourceList })),
);
const WorkspaceSettings = lazy(() =>
  fleetPages().then(({ WorkspaceSettings }) => ({
    default: WorkspaceSettings,
  })),
);

const resources: Resource[] = [
  "customers",
  "managers",
  "vendors",
  "drivers",
  "vehicles",
  "vehicle-assignments",
  "users",
];
const FuelManagement = lazy(() =>
  import("./features/fuel/FuelManagement").then((module) => ({
    default: module.FuelManagement,
  })),
);
const DigitalTrips = lazy(() =>
  import("./features/trips/DigitalTrips").then((module) => ({
    default: module.DigitalTrips,
  })),
);
function ModuleList({ resource }: { resource: Resource }) {
  const { workspace, account } = useWorkspace();
  if (workspace === "driver" && resource === "drivers")
    return <Navigate to="/drivers/me" replace />;
  if (workspace === "vendor" && resource === "vendors")
    return <Navigate to="/vendors/me" replace />;
  if (
    workspace === "management" &&
    resource === "managers" &&
    account.profiles?.managerId &&
    !account.roles.some((role) => role === "ADMIN" || role === "SUPER_ADMIN")
  )
    return <Navigate to="/managers/me" replace />;
  return <ResourceList resource={resource} />;
}
function SelfPage({
  resource,
}: {
  resource: "managers" | "vendors" | "drivers";
}) {
  const { account, workspace } = useWorkspace();
  const authorized =
    resource === "managers"
      ? workspace === "management" && !!account.profiles?.managerId
      : resource === "vendors"
        ? workspace === "vendor" && !!account.profiles?.vendorId
        : !!account.profiles?.driverId;
  return authorized ? (
    <RecordDetails self resource={resource} />
  ) : (
    <Unauthorized />
  );
}
export function App() {
  const auth = useAppSelector((s) => s.session);
  const [restore] = api.useRestoreMutation();
  const attempted = useRef(false);
  useEffect(() => {
    if (auth.status === "starting" && !attempted.current) {
      attempted.current = true;
      void restore();
    }
  }, [auth.status, restore]);
  if (auth.status === "starting")
    return (
      <Box
        className="standalone-page"
        sx={{ display: "flex", alignItems: "center", gap: 2 }}
      >
        <CircularProgress size={24} />
        <Typography>Opening your workspace…</Typography>
      </Box>
    );
  if (auth.status === "unavailable")
    return (
      <Box className="standalone-page">
        <Alert
          severity="error"
          action={
            <Button onClick={() => void restore()} color="inherit">
              Retry
            </Button>
          }
        >
          Could not restore the session. Check your connection.
        </Alert>
      </Box>
    );
  return (
    <>
      <Toaster position="bottom-right" richColors closeButton />
      <Suspense fallback={<LoadingSkeleton />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute allowForced />}>
            <Route path="/change-password" element={<PasswordPage />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route index element={<Dashboard />} />
              <Route
                path="/fuel"
                element={
                  <PermissionGuard resource="fuel">
                    <FuelManagement />
                  </PermissionGuard>
                }
              />
              <Route
                path="/trips"
                element={
                  <PermissionGuard resource="trips">
                    <DigitalTrips />
                  </PermissionGuard>
                }
              />
              {resources.map((resource) => (
                <Route key={resource} path={resource}>
                  <Route
                    index
                    element={
                      <PermissionGuard resource={resource}>
                        <ModuleList resource={resource} />
                      </PermissionGuard>
                    }
                  />
                  <Route
                    path=":id"
                    element={
                      <PermissionGuard resource={resource}>
                        <RecordDetails resource={resource} />
                      </PermissionGuard>
                    }
                  />
                </Route>
              ))}
              <Route
                path="/managers/me"
                element={<SelfPage resource="managers" />}
              />
              <Route
                path="/vendors/me"
                element={<SelfPage resource="vendors" />}
              />
              <Route
                path="/drivers/me"
                element={<SelfPage resource="drivers" />}
              />
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<WorkspaceSettings />} />
              <Route path="/unauthorized" element={<Unauthorized />} />
              <Route path="*" element={<Unauthorized />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
