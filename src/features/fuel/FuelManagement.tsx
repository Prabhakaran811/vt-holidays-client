import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { Image as ImageIcon, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../api/api";
import { isAdmin } from "../../api/session";
import type { FuelEntry, Params } from "../../api/types";
import { useWorkspace } from "../../ui/Shell";

const currency = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    paise / 100,
  );
const fuelDateTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
});
const receiptColumn = {
  position: "sticky",
  right: 0,
  zIndex: 1,
  bgcolor: "background.paper",
  whiteSpace: "nowrap",
} as const;
const tabs = [
  "Overview",
  "All entries",
  "Vehicle history",
  "Analytics",
] as const;
const filters = [
  "search",
  "from",
  "to",
  "vehicleId",
  "driverId",
  "vendorId",
  "managerId",
] as const;
const labels = {
  search: "Search",
  from: "From",
  to: "To",
  vehicleId: "Vehicle",
  driverId: "Driver",
  vendorId: "Vendor",
  managerId: "Manager",
};
const filterResources = {
  vehicleId: "vehicles",
  driverId: "drivers",
  vendorId: "vendors",
  managerId: "managers",
} as const;

function ResourceFilter({
  field,
  value,
  update,
}: {
  field: keyof typeof filterResources;
  value: string;
  update: (value: string) => void;
}) {
  const [search, setSearch] = useState("");
  const resource = filterResources[field];
  const query = api.useListQuery({
    resource,
    params: { limit: 25, ...(search.trim() && { search: search.trim() }) },
  });
  return (
    <Stack spacing={1}>
      <TextField
        size="small"
        label={labels[field] + " lookup"}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <TextField
        select
        size="small"
        label={labels[field]}
        value={value}
        onChange={(e) => update(e.target.value)}
      >
        <MenuItem value="">All</MenuItem>
        {value && !query.data?.items.some((row) => row.id === value) && (
          <MenuItem value={value}>
            Selected {labels[field].toLowerCase()}
          </MenuItem>
        )}
        {query.data?.items.map((row) => (
          <MenuItem key={row.id} value={row.id}>
            {"registrationNumber" in row
              ? String(row.registrationNumber)
              : "vendorName" in row
                ? String(row.vendorName)
                : "user" in row && row.user
                  ? row.user.fullName
                  : row.id}
          </MenuItem>
        ))}
      </TextField>
    </Stack>
  );
}

function ReceiptPreview({
  entry,
  close,
}: {
  entry: FuelEntry;
  close: () => void;
}) {
  const query = api.useFuelReceiptQuery(entry.id, {
    refetchOnMountOrArgChange: true,
  });
  const [zoom, setZoom] = useState(1);
  const [imageFailed, setImageFailed] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  function reload() {
    setImageFailed(false);
    void query.refetch();
  }
  async function download() {
    setDownloadError(false);
    try {
      const link = await query.refetch().unwrap();
      const response = await fetch(link.url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw new Error("Receipt download failed");
      const objectUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = link.originalFileName;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setDownloadError(true);
    }
  }
  return (
    <Dialog
      open
      onClose={close}
      fullWidth
      maxWidth="md"
      aria-labelledby="fuel-receipt-title"
    >
      <DialogTitle
        id="fuel-receipt-title"
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        Fuel receipt
        <IconButton aria-label="Close receipt preview" onClick={close}>
          <X size={20} />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {query.isFetching && (
          <CircularProgress aria-label="Loading receipt" size={22} />
        )}
        {(query.isError || imageFailed) && (
          <Alert
            severity="error"
            action={<Button onClick={reload}>Refresh link</Button>}
          >
            Receipt could not load.
          </Alert>
        )}
        {downloadError && (
          <Alert severity="error">Receipt download failed. Try again.</Alert>
        )}
        {query.currentData && !query.isError && (
          <>
            <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
              <Button onClick={() => setZoom(Math.max(1, zoom - 0.25))}>
                Zoom out
              </Button>
              <Button onClick={() => setZoom(Math.min(3, zoom + 0.25))}>
                Zoom in
              </Button>
              <Button onClick={() => void download()}>Download</Button>
            </Stack>
            {!imageFailed && (
              <Box sx={{ overflow: "auto" }}>
                <img
                  src={query.currentData.url}
                  alt="Fuel receipt"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  style={{ display: "block", width: zoom * 100 + "%" }}
                />
              </Box>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function FuelManagement() {
  const { account } = useWorkspace();
  const [route] = useSearchParams();
  const [tab, setTab] = useState(route.has("vehicleId") ? 2 : 0);
  const [values, setValues] = useState<Params>({
    vehicleId: route.get("vehicleId") ?? "",
  });
  const [applied, setApplied] = useState(values);
  const [pages, setPages] = useState<(string | undefined)[]>([undefined]);
  const [receipt, setReceipt] = useState<FuelEntry>();
  const current = pages.at(-1);
  const params = Object.fromEntries(
    Object.entries(applied).filter(([, value]) => Boolean(value)),
  );
  const list = api.useFuelEntriesQuery(
    {
      ...params,
      limit: 25,
      ...(current && { cursor: current }),
    },
    { skip: tab === 3 },
  );
  const summary = api.useFuelSummaryQuery(params, {
    skip: tab !== 0,
  });
  const analytics = api.useFuelVehicleAnalyticsQuery(params, {
    skip: tab !== 3,
  });
  const storage = api.useFuelStorageQuery(undefined, {
    skip: !isAdmin(account) || tab !== 0,
  });
  const update = (field: string, value: string) =>
    setValues({ ...values, [field]: value });
  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        Fuel Management
      </Typography>
      <Tabs
        value={tab}
        onChange={(_, value: number) => {
          setTab(value);
          setPages([undefined]);
        }}
        variant="scrollable"
      >
        {tabs.map((label) => (
          <Tab key={label} label={label} />
        ))}
      </Tabs>
      <Box
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          setApplied(values);
          setPages([undefined]);
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          flexWrap="wrap"
          useFlexGap
          spacing={1}
          alignItems="start"
        >
          {filters.map((key) =>
            key in filterResources ? (
              (key !== "managerId" || isAdmin(account)) && (
                <ResourceFilter
                  key={key}
                  field={key as keyof typeof filterResources}
                  value={String(values[key] ?? "")}
                  update={(value) => update(key, value)}
                />
              )
            ) : (
              <TextField
                key={key}
                size="small"
                label={labels[key]}
                type={key === "search" ? "search" : "date"}
                value={values[key] ?? ""}
                onChange={(e) => update(key, e.target.value)}
                slotProps={
                  key === "search"
                    ? undefined
                    : { inputLabel: { shrink: true } }
                }
              />
            ),
          )}
          <Button type="submit" variant="contained">
            Apply filters
          </Button>
        </Stack>
      </Box>
      {(list.isError || summary.isError || analytics.isError) && (
        <Alert severity="error">Could not load fuel records.</Alert>
      )}
      {(list.isFetching || summary.isFetching || analytics.isFetching) && (
        <CircularProgress size={24} aria-label="Loading fuel records" />
      )}
      {summary.currentData && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6">Fuel totals</Typography>
          <Typography>
            {summary.currentData.count} entries ·{" "}
            {summary.currentData.quantityMl / 1000} L ·{" "}
            {currency(summary.currentData.totalPaise)}
          </Typography>
        </Paper>
      )}
      {analytics.currentData && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6">Fuel spend by vehicle</Typography>
          {analytics.currentData.length === 0 && (
            <Typography>No fuel entries match the filters.</Typography>
          )}
          <Stack spacing={2} sx={{ mt: 2 }}>
            {analytics.currentData.map((row) => (
              <Box key={row.vehicleId}>
                <Typography>
                  {row.vehicleNumber} · {currency(row.totalPaise)} ·{" "}
                  {row.quantityMl / 1000} L · {row.count} entries
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={
                    (row.totalPaise * 100) /
                    Math.max(1, analytics.currentData?.[0]?.totalPaise ?? 1)
                  }
                  aria-label={"Relative fuel spend for " + row.vehicleNumber}
                />
              </Box>
            ))}
          </Stack>
        </Paper>
      )}
      {storage.currentData && (
        <Alert severity={storage.currentData.warning ? "warning" : "info"}>
          {storage.currentData.files} tracked receipt files ·{" "}
          {(storage.currentData.bytes / 1e6).toFixed(2)} MB fuel storage ·{" "}
          {storage.currentData.percent.toFixed(1)}% used ·{" "}
          {(storage.currentData.remainingBytes / 1e6).toFixed(2)} MB estimated
          remaining · {(storage.currentData.averageBytes / 1000).toFixed(1)} KB
          average
        </Alert>
      )}
      {storage.isError && (
        <Alert severity="warning">Storage usage could not be loaded.</Alert>
      )}
      {list.currentData && (
        <Paper sx={{ overflowX: "auto" }}>
          <Table size="small" aria-label="Fuel entries">
            <TableHead>
              <TableRow>
                {[
                  "Entry",
                  "Date and time (IST)",
                  "Driver",
                  "Vehicle",
                  "Vendor",
                  "Manager",
                  "Fuel type",
                  "Fill",
                  "Odometer",
                  "Quantity",
                  "Price/L",
                  "Total",
                  "Payment",
                  "Paid by",
                  "Fuel station",
                  "Station address",
                  "Receipt number",
                  "GPS coordinates",
                  "GPS accuracy",
                  "Remarks",
                ].map((label) => (
                  <TableCell key={label}>{label}</TableCell>
                ))}
                <TableCell align="center" sx={receiptColumn}>
                  Receipt photo
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {list.currentData.items.map((row) => (
                <TableRow key={row.id}>
                  {[
                    row.fuelEntryId,
                    <Box
                      component="time"
                      dateTime={row.fueledAt}
                      sx={{ whiteSpace: "nowrap" }}
                    >
                      {fuelDateTime.format(new Date(row.fueledAt))}
                    </Box>,
                    row.driverName,
                    row.vehicleNumber,
                    row.vendorName,
                    row.managerName ?? "—",
                    row.fuelType ?? "—",
                    row.fullTank === undefined
                      ? "—"
                      : row.fullTank
                        ? "Full tank"
                        : "Partial fill",
                    row.odometer + " km",
                    row.quantityMl / 1000 + " L",
                    currency(row.pricePaise),
                    currency(row.totalPaise),
                    row.paymentMethod ?? "—",
                    row.paidBy ?? "—",
                    row.stationName ?? "—",
                    row.stationAddress ?? "—",
                    row.receiptNumber ?? "—",
                    row.latitude !== undefined && row.longitude !== undefined
                      ? row.latitude.toFixed(5) +
                        ", " +
                        row.longitude.toFixed(5)
                      : "—",
                    row.accuracy !== undefined ? row.accuracy + " m" : "—",
                    row.remarks ?? "—",
                  ].map((value, index) => (
                    <TableCell key={index}>{value}</TableCell>
                  ))}
                  <TableCell align="center" sx={receiptColumn}>
                    {row.receiptStatus === "ATTACHED" ? (
                      <Tooltip title="View receipt photo">
                        <IconButton
                          size="small"
                          color="primary"
                          aria-label={
                            "View receipt photo for " + row.fuelEntryId
                          }
                          onClick={() => setReceipt(row)}
                        >
                          <ImageIcon size={19} />
                        </IconButton>
                      </Tooltip>
                    ) : row.receiptStatus === "PENDING_UPLOAD" ? (
                      "Awaiting upload"
                    ) : (
                      "—"
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {list.currentData.items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={21}>
                    No fuel entries match the filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <Stack
            className="table-pagination"
            direction="row"
            justifyContent="end"
            spacing={0.5}
            sx={{ px: 1, py: 0.5 }}
          >
            <Button
              size="small"
              disabled={pages.length < 2}
              onClick={() => setPages(pages.slice(0, -1))}
            >
              Previous
            </Button>
            <Button
              size="small"
              disabled={!list.currentData.nextCursor}
              onClick={() =>
                setPages([...pages, list.currentData?.nextCursor ?? undefined])
              }
            >
              Next
            </Button>
          </Stack>
        </Paper>
      )}
      {receipt && (
        <ReceiptPreview entry={receipt} close={() => setReceipt(undefined)} />
      )}
    </Stack>
  );
}
