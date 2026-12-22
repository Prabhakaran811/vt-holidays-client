import { useState } from "react";
import {
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { skipToken } from "@reduxjs/toolkit/query";
import {
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Plus,
  Search,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { api } from "../../api/api";
import type { FleetRecord, Params, Resource, Summary } from "../../api/types";
import { isAdmin, roleLabel } from "../../api/session";
import { useWorkspace } from "../../ui/Shell";
import {
  ConfirmDialog,
  DetailCard,
  EmptyState,
  ErrorState,
  formatDate,
  LoadingSkeleton,
  PageHeader,
  ProfileAvatar,
  StatusChip,
} from "../../ui/common";
import {
  allRoles,
  catalog,
  fieldValue,
  passwordRule,
  recordLabel,
  statuses,
  vehicleTypes,
} from "./catalog";
import {
  RecordForm,
  RoleChips,
  SearchableSelect,
  useDebounced,
} from "./RecordForm";
import { VehicleTripSummary } from "./VehicleTripSummary";

export const pageLimit = 12;
export const activeValue = { Active: true, Inactive: false } as const;
const activeQuery = (value: string) =>
  value in activeValue
    ? activeValue[value as keyof typeof activeValue]
    : undefined;
const valueText = (record: FleetRecord, key: string) => {
  const value = fieldValue(record, key);
  return typeof value === "string" && value ? value : undefined;
};

export function canEdit(
  resource: Resource,
  admin: boolean,
  workspace: string | undefined,
) {
  if (workspace === "driver" || !workspace) return false;
  if (resource === "users" || resource === "managers")
    return admin && workspace === "management";
  if (resource === "vendors") return workspace === "management";
  return true;
}

export function EntityName({
  resource,
  id,
  link = false,
}: {
  resource: Resource;
  id?: string;
  link?: boolean;
}) {
  const query = api.useRecordQuery(
    id ? { resource, path: "/" + resource + "/" + id } : skipToken,
  );
  const label = query.currentData
    ? recordLabel(resource, query.currentData)
    : query.isFetching
      ? "Loading…"
      : "—";
  return query.currentData && link ? (
    <Link className="record-link" to={"/" + resource + "/" + id}>
      {label}
    </Link>
  ) : (
    <>{label}</>
  );
}

function SearchInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <TextField
      size="small"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Search records"
      slotProps={{
        htmlInput: { "aria-label": "Search records" },
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <Search size={17} />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

type Action = "edit" | "toggle" | "delete" | "unassign" | "reset";
function RowActions({
  resource,
  row,
  canWrite,
  onAction,
  href,
}: {
  resource: Resource;
  row: FleetRecord;
  canWrite: boolean;
  onAction: (action: Action) => void;
  href: string;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const choices = (
    resource === "vehicle-assignments"
      ? row.isActive && canWrite
        ? [["unassign", "Unassign vehicle"]]
        : []
      : !canWrite
        ? []
        : [
            ["edit", "Edit"],
            ["toggle", row.isActive ? "Deactivate" : "Activate"],
            ...(resource === "users"
              ? [["reset", "Reset password"]]
              : [["delete", "Delete"]]),
          ]
  ) as [Action, string][];
  return (
    <>
      <Tooltip title="Record actions">
        <IconButton
          size="small"
          aria-label={"Actions for " + recordLabel(resource, row)}
          onClick={(e) => setAnchor(e.currentTarget)}
        >
          <MoreHorizontal size={20} />
        </IconButton>
      </Tooltip>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem component={Link} to={href} onClick={() => setAnchor(null)}>
          View details
        </MenuItem>
        {choices.map(([action, label]) => (
          <MenuItem
            key={action}
            onClick={() => {
              setAnchor(null);
              onAction(action);
            }}
          >
            {label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

const roomy = { flex: 1, minWidth: 132 };
const wrappedRowHeight = () => "auto" as const;
export function DataTable({
  resource,
  rows,
  loading,
  href,
  onAction,
  canWrite,
}: {
  resource: Resource;
  rows: FleetRecord[];
  loading: boolean;
  href: (row: FleetRecord) => string;
  onAction: (action: Action, row: FleetRecord) => void;
  canWrite: boolean;
}) {
  if (loading && !rows.length) return <LoadingSkeleton />;
  if (!rows.length) return <EmptyState />;
  const config = catalog[resource];
  const related = (
    field: string,
    label: string,
    target: Resource,
  ): GridColDef<FleetRecord> => ({
    field,
    headerName: label,
    ...roomy,
    renderCell: ({ row }) => (
      <EntityName resource={target} id={valueText(row, field)} />
    ),
  });
  const columns: GridColDef<FleetRecord>[] = [
    {
      field: "label",
      headerName: config.singular,
      minWidth: 176,
      flex: 1.35,
      renderCell: ({ row }) => (
        <div className="table-record">
          <Link className="record-link" to={href(row)}>
            {recordLabel(resource, row)}
          </Link>
          {resource !== "vehicle-assignments" && (
            <small>{valueText(row, config.code)}</small>
          )}
        </div>
      ),
    },
    ...(resource === "vehicle-assignments"
      ? [
          related("vendorId", "Vendor", "vendors"),
          related("driverId", "Driver", "drivers"),
          related("vehicleId", "Vehicle", "vehicles"),
          {
            field: "assignedAt",
            headerName: "Assigned",
            ...roomy,
            minWidth: 148,
            renderCell: ({ row }: { row: FleetRecord }) =>
              formatDate(valueText(row, "assignedAt"), true),
          },
        ]
      : resource === "vehicles"
        ? [
            {
              field: "vehicleType",
              headerName: "Type",
              minWidth: 100,
              flex: 0.8,
              renderCell: ({ row }: { row: FleetRecord }) =>
                roleLabel(valueText(row, "vehicleType") ?? ""),
            },
            related("vendorId", "Vendor", "vendors"),
          ]
        : resource === "vendors"
          ? [
              {
                field: "contactPerson",
                headerName: "Contact person",
                ...roomy,
              },
              { field: "city", headerName: "City", ...roomy },
              { field: "phoneNumber", headerName: "Phone", ...roomy },
            ]
          : resource === "drivers"
            ? [
                {
                  field: "drivingLicenseNumber",
                  headerName: "Driving licence",
                  ...roomy,
                },
                {
                  field: "licenseExpiryDate",
                  headerName: "Licence expiry",
                  ...roomy,
                  renderCell: ({ row }: { row: FleetRecord }) => (
                    <Expiry value={valueText(row, "licenseExpiryDate")} />
                  ),
                },
                related("vendorId", "Vendor", "vendors"),
              ]
            : resource === "users"
              ? [
                  {
                    field: "roles",
                    headerName: "Roles",
                    minWidth: 220,
                    flex: 1.3,
                    renderCell: ({ row }: { row: FleetRecord }) => (
                      <RoleChips roles={"roles" in row ? row.roles : []} />
                    ),
                  },
                  {
                    field: "mustChangePassword",
                    headerName: "Password",
                    ...roomy,
                    renderCell: ({ row }: { row: FleetRecord }) =>
                      fieldValue(row, "mustChangePassword") ? (
                        <StatusChip value="PASSWORD_CHANGE_REQUIRED" />
                      ) : (
                        "Set"
                      ),
                  },
                ]
              : [
                  {
                    field: "joiningDate",
                    headerName: "Joining date",
                    ...roomy,
                    renderCell: ({ row }: { row: FleetRecord }) =>
                      formatDate(valueText(row, "joiningDate")),
                  },
                ]),
    {
      field: "status",
      headerName: "Status",
      minWidth: 104,
      flex: 0.6,
      renderCell: ({ row }) => (
        <StatusChip
          value={
            resource === "vehicles"
              ? (valueText(row, "status") ?? row.isActive)
              : resource === "vehicle-assignments"
                ? row.isActive
                  ? "Assigned"
                  : "Closed"
                : row.isActive
          }
        />
      ),
    },
    {
      field: "actions",
      headerName: "",
      width: 44,
      align: "right",
      disableColumnMenu: true,
      renderCell: ({ row }) => (
        <RowActions
          resource={resource}
          row={row}
          canWrite={canWrite}
          href={href(row)}
          onAction={(action) => onAction(action, row)}
        />
      ),
    },
  ];
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        maxHeight: pageLimit * 64 + 49,
      }}
    >
      <DataGrid
        loading={loading}
        rows={rows}
        columns={columns}
        hideFooter
        disableColumnSorting
        disableColumnMenu
        disableRowSelectionOnClick
        getRowHeight={
          resource === "users" || resource === "drivers"
            ? wrappedRowHeight
            : undefined
        }
        sx={{
          border: 0,
          bgcolor: "transparent",
          "--DataGrid-containerBackground": "#f3f7fd",
          "& .MuiDataGrid-columnHeaders": { bgcolor: "#f3f7fd" },
          "& .MuiDataGrid-row--dynamicHeight .MuiDataGrid-cell": {
            minHeight: 40,
          },
          "& .MuiDataGrid-row:hover": { bgcolor: "#e8f2ff" },
        }}
      />
    </Box>
  );
}

function ListActions({
  resource,
  row,
  action,
  onClose,
}: {
  resource: Resource;
  row: FleetRecord;
  action: Exclude<Action, "edit">;
  onClose: () => void;
}) {
  const dispatchPath = "/" + resource + "/" + row.id;
  const [save, state] = api.useSaveMutation();
  const [password, setPassword] = useState("");
  const [validation, setValidation] = useState("");
  const label =
    action === "toggle"
      ? row.isActive
        ? "Deactivate"
        : "Activate"
      : action === "unassign"
        ? "Unassign vehicle"
        : action === "reset"
          ? "Reset password"
          : "Delete";
  const submit = async () => {
    if (action === "reset" && !passwordRule.safeParse(password).success) {
      setValidation("Use at least 12 characters and at most 72 UTF-8 bytes.");
      return;
    }
    try {
      await save(
        action === "toggle"
          ? {
              path: dispatchPath + (resource === "users" ? "/status" : ""),
              method: "PATCH",
              body: { isActive: !row.isActive },
            }
          : action === "unassign"
            ? { path: dispatchPath + "/unassign", method: "PATCH" }
            : action === "reset"
              ? {
                  path: dispatchPath + "/reset-password",
                  method: "POST",
                  body: { temporaryPassword: password },
                }
              : { path: dispatchPath, method: "DELETE" },
      ).unwrap();
      toast.success(
        action === "unassign"
          ? "Vehicle unassigned"
          : action === "reset"
            ? "Temporary password set"
            : catalog[resource].singular + " updated",
      );
      onClose();
    } catch {
      /* presented in the dialog */
    }
  };
  return (
    <ConfirmDialog
      title={label}
      confirm={label}
      busy={state.isLoading}
      onClose={onClose}
      onConfirm={submit}
      error={state.error}
      danger={action === "delete" || (action === "toggle" && row.isActive)}
    >
      <Typography variant="body2">
        {action === "unassign"
          ? "This closes the current assignment and preserves its history."
          : action === "reset"
            ? "Set a temporary password. Existing sessions for this account will be revoked."
            : label + " " + recordLabel(resource, row) + "?"}
      </Typography>
      {action === "reset" && (
        <TextField
          margin="normal"
          fullWidth
          type="password"
          autoComplete="new-password"
          label="Temporary password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={!!validation}
          helperText={validation}
        />
      )}
    </ConfirmDialog>
  );
}

export function ResourceList({
  resource,
  path,
  hideHeading = false,
  defaultVendor,
  lockedVendor,
  fixedParams,
}: {
  resource: Resource;
  path?: string;
  hideHeading?: boolean;
  defaultVendor?: string;
  lockedVendor?: boolean;
  fixedParams?: Params;
}) {
  const { account, workspace } = useWorkspace();
  const admin = isAdmin(account);
  const canWrite = canEdit(resource, admin, workspace);
  const config = catalog[resource];
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [vendor, setVendor] = useState("");
  const [driver, setDriver] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [manager, setManager] = useState("");
  const [type, setType] = useState("");
  const [role, setRole] = useState("");
  const [action, setAction] = useState<{ action: Action; row: FleetRecord }>();
  const [create, setCreate] = useState(false);
  const [pager, setPager] = useState<{
    key: string;
    history: (string | undefined)[];
  }>({ key: "", history: [undefined] });
  const term = useDebounced(search);
  const selectedVendor = lockedVendor ? defaultVendor : vendor;
  const options: Params = {
    limit: pageLimit,
    search: term.trim() || undefined,
    isActive:
      resource === "vehicle-assignments"
        ? status === "Assigned"
          ? true
          : status === "Closed"
            ? false
            : undefined
        : activeQuery(status),
    ...((resource === "vehicles" ||
      resource === "drivers" ||
      resource === "vehicle-assignments") &&
      !lockedVendor &&
      !path && { vendorId: selectedVendor || undefined }),
    ...(resource === "vehicles" && {
      status: statuses.includes(status as (typeof statuses)[number])
        ? status
        : undefined,
      vehicleType: type || undefined,
    }),
    ...(resource === "vendors" && !path && { managerId: manager || undefined }),
    ...(resource === "vehicle-assignments" && {
      driverId: driver || undefined,
      ...(!path && { vehicleId: vehicle || undefined }),
    }),
    ...(resource === "users" && { role: role || undefined }),
    ...fixedParams,
  };
  const key = JSON.stringify([path, options]);
  const history = pager.key === key ? pager.history : [undefined];
  const list = api.useListQuery({
    resource,
    path,
    params: { ...options, cursor: history.at(-1) },
  });
  const page = list.currentData;
  const rows = page?.items ?? [];
  const selector = (
    label: string,
    value: string,
    handler: (v: string) => void,
    items: readonly string[],
  ) => (
    <TextField
      size="small"
      select
      label={label}
      value={value}
      onChange={(e) => handler(e.target.value)}
    >
      <MenuItem value="">All</MenuItem>
      {items.map((item) => (
        <MenuItem value={item} key={item}>
          {roleLabel(item)}
        </MenuItem>
      ))}
    </TextField>
  );
  return (
    <>
      {!hideHeading && (
        <PageHeader
          title={config.title}
          description={config.description}
          action={
            canWrite && (
              <Button
                variant="contained"
                startIcon={<Plus size={17} />}
                onClick={() => setCreate(true)}
              >
                {resource === "vehicle-assignments"
                  ? "Assign vehicle"
                  : "New " + config.singular.toLowerCase()}
              </Button>
            )
          }
        />
      )}
      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <div className="data-tools">
          <SearchInput value={search} onChange={setSearch} />
          {selector(
            "Status",
            status,
            setStatus,
            resource === "vehicle-assignments"
              ? ["Assigned", "Closed"]
              : resource === "vehicles"
                ? [...statuses, "Active", "Inactive"]
                : ["Active", "Inactive"],
          )}
          {resource === "vendors" &&
            !path &&
            workspace === "management" &&
            isAdmin(account) && (
              <SearchableSelect
                label="Manager"
                resource="managers"
                value={manager}
                onChange={setManager}
              />
            )}
          {resource === "vehicles" &&
            selector("Vehicle type", type, setType, vehicleTypes)}
          {resource === "users" && selector("Role", role, setRole, allRoles)}
          {!lockedVendor &&
            !path &&
            ["drivers", "vehicles", "vehicle-assignments"].includes(
              resource,
            ) && (
              <SearchableSelect
                label="Vendor"
                resource="vendors"
                value={vendor}
                onChange={(next) => {
                  setVendor(next);
                  setDriver("");
                  setVehicle("");
                }}
              />
            )}
          {resource === "vehicle-assignments" && (
            <>
              <SearchableSelect
                label="Driver"
                resource="drivers"
                value={driver}
                onChange={setDriver}
                params={{ vendorId: selectedVendor || undefined }}
              />
              {!path && (
                <SearchableSelect
                  label="Vehicle"
                  resource="vehicles"
                  value={vehicle}
                  onChange={setVehicle}
                  params={{ vendorId: selectedVendor || undefined }}
                />
              )}
            </>
          )}
        </div>
        {list.error && (
          <Box sx={{ px: 2, mb: 2 }}>
            <ErrorState error={list.error} retry={list.refetch} />
          </Box>
        )}
        {!list.error && (
          <DataTable
            resource={resource}
            rows={rows}
            loading={list.isFetching}
            href={(row) => "/" + resource + "/" + row.id}
            onAction={(action, row) => setAction({ action, row })}
            canWrite={canWrite}
          />
        )}
        <Stack
          className="table-pagination"
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{
            px: 1.5,
            py: 0.5,
            borderTop: "1px solid",
            borderColor: "divider",
          }}
        >
          <Typography variant="caption" color="text.secondary">
            {rows.length} {rows.length === 1 ? "record" : "records"} on this
            page
          </Typography>
          <Stack direction="row" gap={0.5}>
            <Button
              size="small"
              startIcon={<ChevronLeft size={15} />}
              disabled={history.length < 2 || list.isFetching}
              onClick={() => setPager({ key, history: history.slice(0, -1) })}
            >
              Previous
            </Button>
            <Button
              size="small"
              endIcon={<ChevronRight size={15} />}
              disabled={!page?.nextCursor || list.isFetching}
              onClick={() =>
                page?.nextCursor &&
                setPager({ key, history: [...history, page.nextCursor] })
              }
            >
              Next
            </Button>
          </Stack>
        </Stack>
      </Paper>
      {create && (
        <RecordForm
          resource={resource}
          defaultVendor={defaultVendor ?? (vendor || undefined)}
          onClose={() => setCreate(false)}
        />
      )}
      {action?.action === "edit" && (
        <RecordForm
          resource={resource}
          record={action.row}
          onClose={() => setAction(undefined)}
        />
      )}
      {action && action.action !== "edit" && (
        <ListActions
          resource={resource}
          row={action.row}
          action={action.action}
          onClose={() => setAction(undefined)}
        />
      )}
    </>
  );
}

function Expiry({ value }: { value?: string }) {
  if (!value) return <>—</>;
  const now = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  const days = Math.round(
    (Date.parse(value.slice(0, 10)) - Date.parse(now)) / 86400000,
  );
  return (
    <Stack direction="row" gap={0.8} alignItems="center" flexWrap="wrap">
      <span>{formatDate(value)}</span>
      {days < 0 ? (
        <Chip label="Expired" size="small" color="error" variant="outlined" />
      ) : (
        days <= 30 && (
          <Chip
            label="Due soon"
            size="small"
            color="warning"
            variant="outlined"
          />
        )
      )}
    </Stack>
  );
}

const summaryFields = [
  ["totalVendors", "Vendors"],
  ["activeVendors", "Active vendors"],
  ["totalDrivers", "Drivers"],
  ["activeDrivers", "Active drivers"],
  ["totalVehicles", "Vehicles"],
  ["availableVehicles", "Available"],
  ["assignedVehicles", "Assigned"],
  ["maintenanceVehicles", "Maintenance"],
] as const;
export function SummaryValues({ summary }: { summary: Summary }) {
  return (
    <dl className="detail-grid">
      {summaryFields.map(([key, label]) =>
        summary[key] === undefined ? null : (
          <div key={key}>
            <dt>{label}</dt>
            <dd>
              <Typography variant="h6" component="span">
                {summary[key]}
              </Typography>
            </dd>
          </div>
        ),
      )}
    </dl>
  );
}

function RelatedRecord({
  resource,
  path,
  title,
}: {
  resource: Resource;
  path: string;
  title: string;
}) {
  const query = api.useRecordQuery({ resource, path });
  return (
    <DetailCard title={title}>
      {query.error ? (
        <ErrorState error={query.error} retry={query.refetch} />
      ) : query.isFetching && query.currentData === undefined ? (
        <LoadingSkeleton />
      ) : query.currentData ? (
        <Typography fontWeight={700}>
          {recordLabel(resource, query.currentData)}
        </Typography>
      ) : (
        <Typography color="text.secondary">No current assignment.</Typography>
      )}
    </DetailCard>
  );
}

export function RecordDetails({
  resource,
  self = false,
}: {
  resource: Resource;
  self?: boolean;
}) {
  const { id } = useParams();
  const { account, workspace } = useWorkspace();
  const navigate = useNavigate();
  const path = "/" + resource + "/" + (self ? "me" : (id ?? ""));
  const details = api.useRecordQuery(
    self || id ? { resource, path } : skipToken,
  );
  const record = details.currentData;
  const [tab, setTab] = useState("Overview");
  const [action, setAction] = useState<Action>();
  const config = catalog[resource];
  const admin = isAdmin(account);
  const canWrite = !self && canEdit(resource, admin, workspace);
  const summary = api.useSummaryQuery(
    record && (resource === "managers" || resource === "vendors")
      ? "/" + resource + "/" + record.id + "/summary"
      : skipToken,
  );
  const linkedId = record ? valueText(record, "userId") : undefined;
  const linkedAccount = api.useRecordQuery(
    admin && linkedId && ["vendors", "managers"].includes(resource)
      ? { resource: "users", path: "/users/" + linkedId }
      : skipToken,
  );
  const managerUsername =
    record && resource === "managers" && "user" in record
      ? record.user?.username
      : undefined;
  const managerDrivers = api.useListQuery(
    resource === "managers" && record && managerUsername
      ? {
          resource: "drivers",
          path: "/managers/" + record.id + "/drivers",
          params: { search: managerUsername, limit: 100 },
        }
      : skipToken,
  );
  if (details.error)
    return (
      <>
        <PageHeader title={config.singular} />
        <ErrorState error={details.error} retry={details.refetch} />
      </>
    );
  if (!record) return <LoadingSkeleton />;
  const name = recordLabel(resource, record);
  const subpath = "/" + resource + "/" + record.id;
  const tabs =
    resource === "managers"
      ? ["Overview", "Vendors", "Drivers", "Vehicles"]
      : resource === "vendors"
        ? ["Overview", "Drivers", "Vehicles", "Assignments"]
        : resource === "vehicles"
          ? ["Overview", "Assignments"]
          : ["Overview"];
  const fields = config.sections
    .flatMap((section) => section.fields)
    .filter((spec) => spec.type !== "password" && spec.key !== "roles");
  const relatedUser = linkedAccount.currentData;
  const linkedDriver = managerDrivers.currentData?.items.find(
    (driver) => fieldValue(driver, "userId") === linkedId,
  );
  const current = tabs.includes(tab) ? tab : "Overview";
  return (
    <>
      <PageHeader
        title={name}
        description={valueText(record, config.code)}
        action={
          <Stack direction="row" gap={1} alignItems="center">
            {((resource === "drivers" && workspace !== "driver") ||
              resource === "vehicles" ||
              resource === "customers") && (
              <Button
                component={Link}
                to={
                  "/trips?" +
                  (
                    {
                      drivers: "driverId",
                      vehicles: "vehicleId",
                      customers: "customerId",
                    } as Record<string, string>
                  )[resource] +
                  "=" +
                  record.id
                }
                size="small"
              >
                Trip history
              </Button>
            )}
            {resource === "vehicles" && workspace !== "driver" && (
              <Button
                component={Link}
                to={"/fuel?vehicleId=" + record.id}
                size="small"
              >
                Fuel history
              </Button>
            )}
            <StatusChip
              value={
                resource === "vehicles"
                  ? (valueText(record, "status") ?? record.isActive)
                  : record.isActive
              }
            />
            {canWrite && (
              <RowActions
                resource={resource}
                row={record}
                canWrite
                href={subpath}
                onAction={setAction}
              />
            )}
          </Stack>
        }
      />
      {tabs.length > 1 && (
        <Tabs
          value={current}
          onChange={(_event, value: string) => setTab(value)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ mb: 2, borderBottom: "1px solid", borderColor: "divider" }}
        >
          {tabs.map((item) => (
            <Tab label={item} value={item} key={item} />
          ))}
        </Tabs>
      )}
      {current === "Overview" && (
        <>
          {resource === "vehicles" && workspace && (
            <VehicleTripSummary
              key={`${record.id}-${workspace}-${account.profiles?.vendorId ?? ""}`}
              vehicleId={record.id}
              vendorId={
                workspace === "vendor"
                  ? (account.profiles?.vendorId ?? undefined)
                  : undefined
              }
              own={workspace === "driver"}
            />
          )}
          {(resource === "managers" || resource === "vendors") && (
            <DetailCard title="Fleet summary">
              {summary.error ? (
                <ErrorState error={summary.error} retry={summary.refetch} />
              ) : summary.currentData ? (
                <SummaryValues summary={summary.currentData} />
              ) : (
                <LoadingSkeleton />
              )}
            </DetailCard>
          )}
          <DetailCard title={config.singular + " details"}>
            <dl className="detail-grid">
              {resource === "users" && "roles" in record && (
                <>
                  <div>
                    <dt>Roles</dt>
                    <dd>
                      <RoleChips roles={record.roles} />
                    </dd>
                  </div>
                  <div>
                    <dt>Password</dt>
                    <dd>
                      {record.mustChangePassword ? "Change required" : "Set"}
                    </dd>
                  </div>
                </>
              )}
              {["drivers", "managers"].includes(resource) &&
                (resource === "drivers" || "user" in record) &&
                "user" in record &&
                record.user && (
                  <>
                    <div>
                      <dt>Account</dt>
                      <dd>{record.user.username}</dd>
                    </div>
                    <div>
                      <dt>Contact</dt>
                      <dd>{record.user.phoneNumber}</dd>
                    </div>
                    <div>
                      <dt>Email</dt>
                      <dd>{record.user.email ?? "—"}</dd>
                    </div>
                  </>
                )}
              {resource === "vendors" && "manager" in record && (
                <div>
                  <dt>Manager</dt>
                  <dd>
                    {record.manager?.fullName ??
                      record.manager?.managerCode ??
                      "Unassigned"}
                  </dd>
                </div>
              )}
              {resource === "vendors" && (
                <div>
                  <dt>Representative</dt>
                  <dd>
                    {relatedUser
                      ? recordLabel("users", relatedUser)
                      : linkedId
                        ? linkedId === account.id
                          ? account.fullName
                          : "Linked"
                        : "Unlinked"}
                  </dd>
                </div>
              )}
              {resource === "managers" && (
                <div>
                  <dt>Driver profile</dt>
                  <dd>
                    {linkedDriver ? (
                      <Link
                        className="record-link"
                        to={"/drivers/" + linkedDriver.id}
                      >
                        {linkedDriver.isActive
                          ? "Active driver profile"
                          : "Inactive driver profile"}
                      </Link>
                    ) : managerDrivers.isFetching ? (
                      "Checking…"
                    ) : managerDrivers.error ||
                      managerDrivers.currentData?.nextCursor ? (
                      "Unavailable"
                    ) : (
                      "No linked profile in this portfolio"
                    )}
                  </dd>
                </div>
              )}
              {resource === "vendors" &&
                relatedUser &&
                "roles" in relatedUser &&
                relatedUser.roles.includes("DRIVER") && (
                  <div>
                    <dt>Representative access</dt>
                    <dd>Vendor and driver roles</dd>
                  </div>
                )}
              {fields
                .filter(
                  (spec) => spec.key !== "userId" && spec.key !== "managerId",
                )
                .map((spec) => (
                  <div key={spec.key}>
                    <dt>{spec.label}</dt>
                    <dd>
                      {spec.type === "date" ? (
                        spec.key.endsWith("ExpiryDate") ? (
                          <Expiry value={valueText(record, spec.key)} />
                        ) : (
                          formatDate(valueText(record, spec.key))
                        )
                      ) : spec.lookup ? (
                        <EntityName
                          resource={spec.lookup}
                          id={valueText(record, spec.key)}
                        />
                      ) : spec.type === "select" ? (
                        roleLabel(valueText(record, spec.key) ?? "—")
                      ) : (
                        String(fieldValue(record, spec.key) ?? "—")
                      )}
                    </dd>
                  </div>
                ))}
              {resource === "vehicle-assignments" && (
                <>
                  <div>
                    <dt>Assigned at</dt>
                    <dd>{formatDate(valueText(record, "assignedAt"), true)}</dd>
                  </div>
                  <div>
                    <dt>Unassigned at</dt>
                    <dd>
                      {formatDate(valueText(record, "unassignedAt"), true)}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </DetailCard>
          {resource === "drivers" && (
            <RelatedRecord
              resource="vehicles"
              path={subpath + "/vehicle"}
              title="Current vehicle"
            />
          )}
          {resource === "vehicles" && (
            <RelatedRecord
              resource="drivers"
              path={subpath + "/driver"}
              title="Current driver"
            />
          )}
        </>
      )}
      {current !== "Overview" && (
        <ResourceList
          key={current}
          resource={
            current === "Assignments"
              ? "vehicle-assignments"
              : (current.toLowerCase() as Resource)
          }
          hideHeading
          path={
            current === "Assignments" && resource === "vendors"
              ? undefined
              : subpath + "/" + current.toLowerCase()
          }
          defaultVendor={resource === "vendors" ? record.id : undefined}
          lockedVendor={resource === "vendors"}
          fixedParams={
            current === "Assignments" && resource === "vendors"
              ? { vendorId: record.id }
              : undefined
          }
        />
      )}
      {action === "edit" && (
        <RecordForm
          resource={resource}
          record={record}
          onClose={() => setAction(undefined)}
        />
      )}
      {action && action !== "edit" && (
        <ListActions
          resource={resource}
          row={record}
          action={action}
          onClose={() => {
            setAction(undefined);
            if (action === "delete") navigate("/" + resource);
          }}
        />
      )}
    </>
  );
}

export function Profile() {
  const { account } = useWorkspace();
  const current = api.useMeQuery();
  const user = current.currentData ?? account;
  return (
    <>
      <PageHeader
        title="My Profile"
        description="Review your identity and linked workspaces."
        action={
          <Button component={Link} to="/change-password" variant="outlined">
            Change password
          </Button>
        }
      />
      <DetailCard>
        <Stack direction="row" alignItems="center" gap={1.5}>
          <ProfileAvatar name={user.fullName} />
          <div>
            <Typography variant="h6">{user.fullName}</Typography>
            <Typography variant="body2" color="text.secondary">
              {user.username}
            </Typography>
          </div>
        </Stack>
        <dl className="detail-grid">
          <div>
            <dt>Email</dt>
            <dd>{user.email ?? "—"}</dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>{user.phoneNumber}</dd>
          </div>
          <div>
            <dt>Last sign-in</dt>
            <dd>{formatDate(user.lastLoginAt, true)}</dd>
          </div>
          <div>
            <dt>Roles</dt>
            <dd>
              <RoleChips roles={user.roles ?? [user.role]} />
            </dd>
          </div>
        </dl>
      </DetailCard>
      {current.error && (
        <ErrorState error={current.error} retry={current.refetch} />
      )}
    </>
  );
}

export function WorkspaceSettings() {
  const { compact, toggleCompact, workspace } = useWorkspace();
  return (
    <>
      <PageHeader
        title="Settings"
        description="Manage how your transport workspace is displayed."
      />
      <DetailCard title="Display preferences">
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Desktop navigation is currently {compact ? "collapsed" : "expanded"}.
          This preference is saved on this browser.
        </Typography>
        <Button variant="outlined" onClick={toggleCompact}>
          {compact ? "Expand" : "Collapse"} desktop sidebar
        </Button>
      </DetailCard>
      <DetailCard title="Workspace">
        <Typography>{roleLabel(workspace ?? "account")}</Typography>
        <Typography color="text.secondary" variant="body2">
          Operational timestamps are displayed in Asia/Kolkata.
        </Typography>
      </DetailCard>
    </>
  );
}
