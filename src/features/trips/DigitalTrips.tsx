import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Drawer,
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
  Typography,
} from "@mui/material";
import { skipToken } from "@reduxjs/toolkit/query";
import { useSearchParams } from "react-router-dom";
import { api } from "../../api/api";
import { useAppDispatch } from "../../api/store";
import type { DigitalTrip } from "../../api/types";
import { isAdmin, roleLabel } from "../../api/session";
import { useWorkspace } from "../../ui/Shell";
import {
  DetailCard,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  StatusChip,
  formatDate,
} from "../../ui/common";
import { SearchableSelect } from "../fleet/RecordForm";
import { downloadTripsExcel } from "./trip-export";
import { Download, ListFilter, MapPin, RotateCcw } from "lucide-react";
import { LiveTracking, TripRouteMap } from "./TripTrackingMap";

export function DigitalTrips() {
  const { account, workspace } = useWorkspace();
  const own = workspace === "driver";
  const dispatch = useAppDispatch();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const [showLive, setShowLive] = useState(false);
  const [search, setSearch] = useSearchParams();
  const dateStart = search.get("from") ?? "",
    dateEnd = search.get("to") ?? "";
  const [active, setActive] = useState("all");
  const [selected, setSelected] = useState<string>();
  const [page, setPage] = useState<{
    key: string;
    cursors: (string | undefined)[];
  }>({ key: "", cursors: [undefined] });
  const invalid = !!dateStart && !!dateEnd && dateStart > dateEnd;
  const update = (key: string, value: string) => {
    const params = new URLSearchParams(search);
    if (value) params.set(key, value);
    else params.delete(key);
    setSearch(params, { replace: true });
  };
  const criteria = {
    from: dateStart || undefined,
    to: dateEnd || undefined,
    driverId: search.get("driverId") ?? undefined,
    vehicleId: search.get("vehicleId") ?? undefined,
    customerId: search.get("customerId") ?? undefined,
    vendorId: search.get("vendorId") ?? undefined,
    status: active === "all" ? undefined : active,
    limit: 20,
  };
  const hasFilters =
    active !== "all" ||
    Boolean(
      criteria.from ||
      criteria.to ||
      criteria.driverId ||
      criteria.vehicleId ||
      criteria.customerId ||
      criteria.vendorId,
    );
  const clearFilters = () => {
    const params = new URLSearchParams(search);
    for (const filter of [
      "from",
      "to",
      "driverId",
      "vehicleId",
      "customerId",
      "vendorId",
    ])
      params.delete(filter);
    setSearch(params, { replace: true });
    setActive("all");
    setPage({ key: "", cursors: [undefined] });
  };
  const key = JSON.stringify(criteria);
  const cursors = page.key === key ? page.cursors : [undefined];
  const list = api.useDigitalTripsQuery(
    invalid
      ? skipToken
      : { own, params: { ...criteria, cursor: cursors.at(-1) } },
  );
  const summary = api.useDigitalTripSummaryQuery(
    invalid
      ? skipToken
      : { own, params: { ...criteria, limit: undefined, status: active } },
  );
  const detail = api.useDigitalTripQuery(selected ?? skipToken);
  const [conflictCursor, setConflictCursor] = useState<string>();
  const conflicts = api.useTripConflictsQuery(
    own ? skipToken : { limit: 15, cursor: conflictCursor },
  );
  const rows = list.currentData?.items ?? [];
  const record = detail.currentData;
  async function exportTrips() {
    if (invalid || exporting) return;
    setExporting(true);
    setExportError(false);
    try {
      const trips: DigitalTrip[] = [];
      let cursor: string | undefined;
      do {
        const result = await dispatch(
          api.endpoints.digitalTrips.initiate(
            { own, params: { ...criteria, limit: 100, cursor } },
            { subscribe: false, forceRefetch: true },
          ),
        ).unwrap();
        trips.push(...result.items);
        if (result.nextCursor && result.nextCursor === cursor)
          throw new Error("Trip export cursor did not advance");
        cursor = result.nextCursor ?? undefined;
      } while (cursor);
      await downloadTripsExcel(trips);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }
  return (
    <>
      <PageHeader
        title="Trip Management"
        description="Review active trips, finished trip sheets and fleet distance."
        action={
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Button
              variant={showLive ? "contained" : "outlined"}
              startIcon={<MapPin size={18} />}
              onClick={() => setShowLive(!showLive)}
              aria-pressed={showLive}
            >
              {showLive ? "Hide live map" : "Live tracking"}
            </Button>
            <Button
              variant="contained"
              startIcon={<Download size={18} />}
              disabled={invalid || exporting}
              onClick={() => void exportTrips()}
            >
              {exporting ? "Preparing Excel…" : "Download Excel"}
            </Button>
          </Stack>
        }
      />
      {exportError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Could not export trips. Please retry.
        </Alert>
      )}
      {showLive && !invalid && (
        <LiveTracking
          own={own}
          params={{ ...criteria, status: undefined }}
          openTrip={setSelected}
        />
      )}
      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <Tabs
          value={active}
          onChange={(_e, value: string) => setActive(value)}
          variant="scrollable"
        >
          <Tab label="All trips" value="all" />
          <Tab label="Active trips" value="IN_PROGRESS" />
          <Tab label="Completed trips" value="COMPLETED" />
          <Tab label="Cancelled trips" value="CANCELLED" />
        </Tabs>
        <Box
          component="section"
          aria-label="Trip filters"
          sx={{
            p: { xs: 1.5, sm: 2 },
            borderTop: 1,
            borderBottom: 1,
            borderColor: "divider",
            bgcolor: "background.default",
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ mb: 1.5 }}
          >
            <Stack direction="row" alignItems="center" spacing={1}>
              <ListFilter size={18} />
              <Typography variant="subtitle2" fontWeight={700}>
                Filters
              </Typography>
            </Stack>
            <Button
              size="small"
              variant="text"
              startIcon={<RotateCcw size={15} />}
              disabled={!hasFilters}
              onClick={clearFilters}
            >
              Clear filters
            </Button>
          </Stack>
          <Box
            sx={{
              display: "grid",
              gap: 1.5,
              alignItems: "start",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                sm: "repeat(2, minmax(0, 1fr))",
                md: "repeat(3, minmax(0, 1fr))",
              },
              "& .MuiInputBase-root": { bgcolor: "background.paper" },
              "& > *": { minWidth: 0 },
            }}
          >
            <TextField
              type="date"
              size="small"
              label="From"
              value={dateStart}
              onChange={(e) => update("from", e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
            <TextField
              type="date"
              size="small"
              label="To"
              value={dateEnd}
              onChange={(e) => update("to", e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
            {!own && (
              <>
                <SearchableSelect
                  size="small"
                  label="Driver"
                  resource="drivers"
                  value={criteria.driverId ?? ""}
                  onChange={(v) => update("driverId", v)}
                />
                <SearchableSelect
                  size="small"
                  label="Vehicle"
                  resource="vehicles"
                  value={criteria.vehicleId ?? ""}
                  onChange={(v) => update("vehicleId", v)}
                />
                <SearchableSelect
                  size="small"
                  label="Vendor"
                  resource="vendors"
                  value={criteria.vendorId ?? ""}
                  onChange={(v) => update("vendorId", v)}
                />
              </>
            )}
            {isAdmin(account) && (
              <SearchableSelect
                size="small"
                label="Customer"
                resource="customers"
                value={criteria.customerId ?? ""}
                onChange={(v) => update("customerId", v)}
              />
            )}
            {!isAdmin(account) && criteria.customerId && (
              <Button onClick={() => update("customerId", "")}>
                Clear customer filter
              </Button>
            )}
          </Box>
        </Box>
        {!invalid && (
          <Box sx={{ p: 2, borderBottom: 1, borderColor: "divider" }}>
            {summary.error ? (
              <ErrorState error={summary.error} retry={summary.refetch} />
            ) : (
              <Stack direction={{ xs: "column", sm: "row" }} gap={2}>
                {[
                  ["Total rides", summary.currentData?.totalTrips, ""],
                  ["Total KM (odometer)", summary.currentData?.totalKm, " km"],
                ].map(([label, value, unit]) => (
                  <Paper key={label} variant="outlined" sx={{ p: 2, flex: 1 }}>
                    <Typography variant="body2" color="text.secondary">
                      {label}
                    </Typography>
                    <Typography variant="h5" fontWeight={700}>
                      {typeof value === "number"
                        ? value.toLocaleString("en-IN", {
                            maximumFractionDigits: 3,
                          }) + unit
                        : "—"}
                    </Typography>
                  </Paper>
                ))}
              </Stack>
            )}
          </Box>
        )}
        {invalid ? (
          <Typography color="error" sx={{ p: 2 }}>
            End date must be on or after the start date.
          </Typography>
        ) : list.error ? (
          <ErrorState error={list.error} retry={list.refetch} />
        ) : list.isFetching && !rows.length ? (
          <LoadingSkeleton />
        ) : !rows.length ? (
          <EmptyState />
        ) : (
          <Box sx={{ overflowX: "auto" }}>
            <Table size="small" sx={{ minWidth: 1000 }}>
              <TableHead>
                <TableRow>
                  {[
                    "Trip",
                    "Customer",
                    "Driver",
                    "Cab",
                    "Started",
                    "Status",
                    "Start KM",
                    "End KM",
                    "Odometer distance",
                    "GPS distance (straight-line)",
                  ].map((item) => (
                    <TableCell key={item}>{item}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((trip) => (
                  <TableRow key={trip.id}>
                    <TableCell>
                      <Button
                        size="small"
                        sx={{
                          whiteSpace: "nowrap",
                          justifyContent: "flex-start",
                          px: 0,
                        }}
                        onClick={() => setSelected(trip.id)}
                      >
                        {trip.tripId}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        sx={{
                          textAlign: "left",
                          justifyContent: "flex-start",
                          px: 0,
                        }}
                        onClick={() => update("customerId", trip.customerId)}
                      >
                        {trip.customerNameSnapshot}
                      </Button>
                    </TableCell>
                    <TableCell>{trip.driverNameSnapshot}</TableCell>
                    <TableCell>{trip.vehicleNumberSnapshot}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {formatDate(trip.startTime, true)}
                    </TableCell>
                    <TableCell>
                      <StatusChip value={trip.status} />
                    </TableCell>
                    <TableCell>{trip.startKm}</TableCell>
                    <TableCell>{trip.endKm ?? "—"}</TableCell>
                    <TableCell>
                      {trip.totalKm === undefined ? "—" : trip.totalKm + " km"}
                    </TableCell>
                    <TableCell>
                      {trip.gpsDistanceKm === undefined
                        ? "—"
                        : trip.gpsDistanceKm + " km"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
        <Stack
          className="table-pagination"
          direction="row"
          justifyContent="flex-end"
          sx={{ px: 1, py: 0.5 }}
        >
          <Button
            size="small"
            disabled={cursors.length <= 1 || list.isFetching}
            onClick={() => setPage({ key, cursors: cursors.slice(0, -1) })}
          >
            Previous
          </Button>
          <Button
            size="small"
            disabled={!list.currentData?.nextCursor || list.isFetching}
            onClick={() =>
              setPage({
                key,
                cursors: [
                  ...cursors,
                  list.currentData?.nextCursor ?? undefined,
                ],
              })
            }
          >
            Next
          </Button>
        </Stack>
      </Paper>
      {!own && (
        <Box sx={{ mt: 2 }}>
          <DetailCard title="Trip synchronization review">
            {conflicts.error ? (
              <ErrorState error={conflicts.error} retry={conflicts.refetch} />
            ) : conflicts.isFetching && !conflicts.currentData ? (
              <LoadingSkeleton />
            ) : conflicts.currentData?.items.length ? (
              <Stack spacing={1}>
                {conflicts.currentData.items.map((item) => (
                  <div key={item.id}>
                    <strong>{roleLabel(item.reasonCode)}</strong> ·{" "}
                    {roleLabel(item.stage)} · {formatDate(item.createdAt, true)}
                    <Typography variant="body2" color="text.secondary">
                      Local trip {item.clientTripId}
                    </Typography>
                    <details>
                      <summary>Captured readings</summary>
                      {(
                        [
                          ["Start", item.start],
                          ["End", item.end],
                        ] as const
                      ).map(
                        ([label, event]) =>
                          event && (
                            <Typography key={label} variant="body2">
                              {label} · {formatDate(event.time, true)} ·{" "}
                              {event.km} km ·{" "}
                              {event.location.address ??
                                event.location.latitude +
                                  ", " +
                                  event.location.longitude}{" "}
                              · ±{event.location.accuracy} m
                            </Typography>
                          ),
                      )}
                    </details>
                    {item.serverTripId && (
                      <Button onClick={() => setSelected(item.serverTripId)}>
                        Open trip
                      </Button>
                    )}
                  </div>
                ))}
                <Stack direction="row">
                  <Button
                    disabled={!conflictCursor}
                    onClick={() => setConflictCursor(undefined)}
                  >
                    First page
                  </Button>
                  <Button
                    disabled={!conflicts.currentData.nextCursor}
                    onClick={() =>
                      setConflictCursor(
                        conflicts.currentData?.nextCursor ?? undefined,
                      )
                    }
                  >
                    Next
                  </Button>
                </Stack>
              </Stack>
            ) : (
              <Typography color="text.secondary">
                No conflicts awaiting review in this scope.
              </Typography>
            )}
          </DetailCard>
        </Box>
      )}
      <Drawer
        anchor="right"
        open={!!selected}
        onClose={() => setSelected(undefined)}
        slotProps={{ paper: { sx: { width: "min(100vw,520px)", p: 3 } } }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ mb: 2 }}
        >
          <Typography variant="h5">Digital trip sheet</Typography>
          <Button onClick={() => setSelected(undefined)}>Close</Button>
        </Stack>
        {detail.error ? (
          <ErrorState error={detail.error} />
        ) : !record ? (
          <LoadingSkeleton />
        ) : (
          <>
            <TripRouteMap key={record.id} trip={record} />
            <DetailCard title={record.tripId}>
              <dl className="detail-grid">
                {[
                  ["Customer", record.customerNameSnapshot],
                  ["Driver", record.driverNameSnapshot],
                  ["Cab", record.vehicleNumberSnapshot],
                  ["Status", roleLabel(record.status)],
                  ["Started", formatDate(record.startTime, true)],
                  ["Ended", formatDate(record.endTime, true)],
                  ["Start KM", record.startKm],
                  ["End KM", record.endKm],
                  ["Total KM", record.totalKm],
                  ["GPS distance (straight-line, km)", record.gpsDistanceKm],
                  [
                    "Duration (minutes)",
                    record.durationSeconds === undefined
                      ? undefined
                      : Math.round(record.durationSeconds / 60),
                  ],
                  ["Trip type", record.tripType],
                  [
                    "Start location",
                    record.startAddress ??
                      (record.startLocation
                        ? record.startLocation.latitude +
                          ", " +
                          record.startLocation.longitude
                        : undefined),
                  ],
                  [
                    "End location",
                    record.endAddress ??
                      (record.endLocation
                        ? record.endLocation.latitude +
                          ", " +
                          record.endLocation.longitude
                        : undefined),
                  ],
                  ["Remarks", record.remarks ?? record.startRemarks],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value ?? "—"}</dd>
                  </div>
                ))}
              </dl>
            </DetailCard>
          </>
        )}
      </Drawer>
    </>
  );
}
