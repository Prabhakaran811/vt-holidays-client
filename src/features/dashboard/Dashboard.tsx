import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { skipToken } from "@reduxjs/toolkit/query";
import {
  ArrowUpRight,
  Building2,
  CarFront,
  ClipboardList,
  Route,
  Users,
  Wrench,
} from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Link } from "react-router-dom";
import { api } from "../../api/api";
import { isAdmin, workspaceName } from "../../api/session";
import type { FleetRecord, Summary } from "../../api/types";
import { useWorkspace } from "../../ui/Shell";
import {
  DetailCard,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
} from "../../ui/common";
import { DataTable } from "../fleet/FleetPages";
import { recordLabel } from "../fleet/catalog";
import { SearchableSelect } from "../fleet/RecordForm";

const chartColors = ["#16845B", "#064BA7", "#D97706", "#8292A9"];
const vehicleMetrics = [
  ["Available", "availableVehicles"],
  ["Assigned", "assignedVehicles"],
  ["Maintenance", "maintenanceVehicles"],
] as const;
const stats = [
  ["Vendors", "totalVendors", Building2],
  ["Drivers", "totalDrivers", Users],
  ["Active drivers", "activeDrivers", Users],
  ["Total vehicles", "totalVehicles", CarFront],
  ["Available vehicles", "availableVehicles", CarFront],
  ["Assigned vehicles", "assignedVehicles", ClipboardList],
  ["Maintenance vehicles", "maintenanceVehicles", Wrench],
] as const;

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof CarFront;
}) {
  return (
    <Paper variant="outlined" className="stat-card">
      <div className="stat-icon">
        <Icon size={17} />
      </div>
      <Typography variant="h5" sx={{ mt: 1.15 }}>
        {value.toLocaleString("en-IN")}
      </Typography>
      <Typography color="text.secondary" variant="body2">
        {label}
      </Typography>
    </Paper>
  );
}
function StatusDistribution({ summary }: { summary: Summary }) {
  const items = [
    ...vehicleMetrics.map(([name, key], index) => ({
      name,
      value: summary[key],
      fill: chartColors[index],
    })),
    {
      name: "Inactive",
      value: Math.max(
        0,
        summary.totalVehicles -
          summary.availableVehicles -
          summary.assignedVehicles -
          summary.maintenanceVehicles,
      ),
      fill: chartColors[3],
    },
  ];
  return (
    <DetailCard title="Vehicle status">
      {summary.totalVehicles > 0 ? (
        <div className="chart-layout">
          <div className="donut" aria-hidden="true">
            <ResponsiveContainer width="100%" height={156} minWidth={100}>
              <PieChart>
                <Pie
                  data={items}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={49}
                  outerRadius={70}
                  isAnimationActive={false}
                  stroke="none"
                >
                  {items.map((item) => (
                    <Cell key={item.name} fill={item.fill} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <span>
              <strong>{summary.totalVehicles}</strong>
              <small>vehicles</small>
            </span>
          </div>
          <ul className="chart-legend">
            {items.map((item) => (
              <li key={item.name}>
                <i style={{ background: item.fill }} />
                {item.name}
                <strong>{item.value}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <EmptyState
          title="No vehicles in this scope"
          detail="Vehicle status will appear after vehicles are added."
        />
      )}
    </DetailCard>
  );
}
function DistributionItem({
  resource,
  record,
  kind,
}: {
  resource: "managers" | "vendors";
  record: FleetRecord;
  kind: "totalVehicles" | "totalVendors";
}) {
  const stat = api.useSummaryQuery(
    "/" + resource + "/" + record.id + "/summary",
  );
  return (
    <li>
      <Link to={"/" + resource + "/" + record.id}>
        {recordLabel(resource, record)}
      </Link>
      <strong>
        {stat.error ? "Unavailable" : (stat.currentData?.[kind] ?? "…")}
      </strong>
    </li>
  );
}
function Distribution({
  resource,
  path,
  managerId,
}: {
  resource: "managers" | "vendors";
  path?: string;
  managerId?: string;
}) {
  const list = api.useListQuery({
    resource,
    path,
    params: { limit: 5, managerId },
  });
  const kind = resource === "vendors" ? "totalVehicles" : "totalVendors";
  const items = list.currentData?.items ?? [];
  return (
    <DetailCard
      title={resource === "vendors" ? "Fleet by vendor" : "Vendors by manager"}
    >
      {list.error ? (
        <ErrorState error={list.error} retry={list.refetch} />
      ) : list.isFetching && !items.length ? (
        <LoadingSkeleton />
      ) : items.length ? (
        <>
          <ul className="distribution">
            {items.map((record) => (
              <DistributionItem
                key={record.id}
                resource={resource}
                record={record}
                kind={kind}
              />
            ))}
          </ul>
          {list.currentData?.nextCursor && (
            <Button size="small" component={Link} to={"/" + resource}>
              View all {resource}
            </Button>
          )}
        </>
      ) : (
        <EmptyState
          title={"No " + resource + " in this scope"}
          detail="Records will appear when they are added."
        />
      )}
    </DetailCard>
  );
}

export function Dashboard() {
  const { account, workspace } = useWorkspace();
  const admin = isAdmin(account) && workspace === "management";
  const [selection, setSelection] = useState<string>();
  const [scopeType, setScopeType] = useState<"managers" | "vendors">(
    "managers",
  );
  const initialScope = api.useListQuery(
    admin ? { resource: scopeType, params: { limit: 1 } } : skipToken,
  );
  const selected = selection ?? initialScope.currentData?.items[0]?.id ?? "";
  const managerId = admin
    ? scopeType === "managers"
      ? selected
      : undefined
    : workspace === "management"
      ? account.profiles?.managerId
      : undefined;
  const vendorId = admin
    ? scopeType === "vendors"
      ? selected
      : undefined
    : workspace === "vendor"
      ? account.profiles?.vendorId
      : undefined;
  const summaryPath = managerId
    ? "/managers/" + managerId + "/summary"
    : vendorId
      ? "/vendors/" + vendorId + "/summary"
      : undefined;
  const summary = api.useSummaryQuery(summaryPath ?? skipToken);
  const feed = api.useListQuery(
    workspace && workspace !== "driver"
      ? {
          resource: "vehicle-assignments",
          params: { limit: 5, vendorId: vendorId || undefined },
        }
      : skipToken,
  );
  const available = summary.currentData;
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Monitor fleet availability and manage transport operations."
        action={
          workspace === "management" || workspace === "vendor" ? (
            <Button
              component={Link}
              to="/vehicle-assignments"
              variant="contained"
              endIcon={<ArrowUpRight size={16} />}
            >
              Assignments
            </Button>
          ) : undefined
        }
      />
      <section className="dashboard-banner">
        <Stack direction="row" sx={{ alignItems: "center", gap: 1.7 }}>
          <Box
            sx={{
              display: "grid",
              placeItems: "center",
              width: 46,
              height: 46,
              borderRadius: "10px",
              bgcolor: "#ffffff14",
              color: "#96c5f9",
            }}
          >
            <Route size={23} />
          </Box>
          <div>
            <Typography variant="h6">Fleet overview</Typography>
            <Typography variant="body2" sx={{ color: "#c3ddff", mt: 0.3 }}>
              {workspace
                ? workspaceName[workspace] + " workspace"
                : "Account workspace"}
            </Typography>
          </div>
        </Stack>
        {admin && (
          <Button
            component={Link}
            to="/managers"
            color="secondary"
            variant="outlined"
            endIcon={<ArrowUpRight size={15} />}
          >
            Manage fleet hierarchy
          </Button>
        )}
        {workspace === "driver" && (
          <Button
            component={Link}
            to="/drivers/me"
            color="secondary"
            variant="outlined"
            endIcon={<ArrowUpRight size={15} />}
          >
            My driver profile
          </Button>
        )}
      </section>
      {!workspace && (
        <Alert severity="info">
          This account does not have an active fleet profile. Contact an
          administrator to link one.
        </Alert>
      )}
      {workspace === "driver" && (
        <DetailCard title="Driver access">
          <Typography color="text.secondary">
            Your profile shows your current vehicle and licence expiry.
          </Typography>
          <Button component={Link} to="/drivers/me" sx={{ mt: 1 }}>
            Open driver profile
          </Button>
        </DetailCard>
      )}
      {admin && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <div className="dashboard-filter">
            <Stack direction="row" gap={0.75}>
              <Chip
                clickable
                color={scopeType === "managers" ? "primary" : "default"}
                label="By manager"
                onClick={() => {
                  setScopeType("managers");
                  setSelection(undefined);
                }}
              />
              <Chip
                clickable
                color={scopeType === "vendors" ? "primary" : "default"}
                label="By vendor"
                onClick={() => {
                  setScopeType("vendors");
                  setSelection(undefined);
                }}
              />
            </Stack>
            <SearchableSelect
              key={scopeType}
              label={
                scopeType === "managers" ? "Select manager" : "Select vendor"
              }
              resource={scopeType}
              value={selected}
              onChange={setSelection}
            />
          </div>
          {!selected && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.2 }}>
              Select a manager or vendor to see their fleet totals.
            </Typography>
          )}
        </Paper>
      )}
      {summary.error && (
        <ErrorState error={summary.error} retry={summary.refetch} />
      )}
      {summary.isFetching && !available && <LoadingSkeleton />}
      {available && (
        <>
          <section aria-label="Fleet totals" className="metric-grid">
            {stats.map(([label, key, icon]) =>
              available[key] === undefined ? null : (
                <StatCard
                  key={key}
                  icon={icon}
                  label={label}
                  value={available[key]}
                />
              ),
            )}
            <StatCard
              icon={CarFront}
              label="Inactive vehicles"
              value={Math.max(
                0,
                available.totalVehicles -
                  available.availableVehicles -
                  available.assignedVehicles -
                  available.maintenanceVehicles,
              )}
            />
          </section>
          <div className="dashboard-grid">
            <StatusDistribution summary={available} />
            {workspace !== "vendor" && !vendorId && (
              <Distribution
                resource="vendors"
                managerId={managerId || undefined}
              />
            )}
          </div>
        </>
      )}
      {admin && (
        <div className="dashboard-grid">
          <Distribution resource="managers" />
          {!available && <Distribution resource="vendors" />}
        </div>
      )}
      {workspace && workspace !== "driver" && (
        <DetailCard title="Vehicle assignments">
          {feed.error ? (
            <ErrorState error={feed.error} retry={feed.refetch} />
          ) : (
            <DataTable
              resource="vehicle-assignments"
              rows={feed.currentData?.items ?? []}
              loading={feed.isFetching}
              canWrite={false}
              href={(item) => "/vehicle-assignments/" + item.id}
              onAction={() => undefined}
            />
          )}
          <Button
            size="small"
            component={Link}
            to="/vehicle-assignments"
            endIcon={<ArrowUpRight size={15} />}
            sx={{ mt: 1 }}
          >
            Open assignments
          </Button>
        </DetailCard>
      )}
    </>
  );
}
