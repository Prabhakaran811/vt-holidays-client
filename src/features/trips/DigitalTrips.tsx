import { useState } from "react";
import {
  Box,
  Button,
  Drawer,
  MenuItem,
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

export function DigitalTrips() {
  const { account, workspace } = useWorkspace();
  const own = workspace === "driver";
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
      : { own, params: { from: criteria.from, to: criteria.to } },
  );
  const detail = api.useDigitalTripQuery(selected ?? skipToken);
  const [conflictCursor, setConflictCursor] = useState<string>();
  const conflicts = api.useTripConflictsQuery(
    own ? skipToken : { limit: 15, cursor: conflictCursor },
  );
  const rows = list.currentData?.items ?? [];
  const record = detail.currentData;
  return (
    <>
      <PageHeader
        title="Trip Management"
        description="Review active trips, finished trip sheets and fleet distance."
      />
      <DetailCard title="Completed trips in the date range">
        {summary.error ? (
          <ErrorState error={summary.error} />
        ) : (
          <Stack direction="row" gap={4}>
            <div>
              <Typography color="text.secondary">Total trips</Typography>
              <strong>{summary.currentData?.totalTrips ?? "—"}</strong>
            </div>
            <div>
              <Typography color="text.secondary">Total kilometres</Typography>
              <strong>{summary.currentData?.totalKm ?? "—"}</strong>
            </div>
          </Stack>
        )}
      </DetailCard>
      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <Tabs
          value={active}
          onChange={(_e, value: string) => setActive(value)}
          variant="scrollable"
        >
          <Tab label="All trips" value="all" />
          <Tab label="Active trips" value="IN_PROGRESS" />
          <Tab label="Completed trips" value="COMPLETED" />
        </Tabs>
        <div className="data-tools">
          <TextField
            type="date"
            size="small"
            label="From"
            value={dateStart}
            onChange={(e) => update("from", e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            type="date"
            size="small"
            label="To"
            value={dateEnd}
            onChange={(e) => update("to", e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          {!own && (
            <>
              <SearchableSelect
                label="Driver"
                resource="drivers"
                value={criteria.driverId ?? ""}
                onChange={(v) => update("driverId", v)}
              />
              <SearchableSelect
                label="Vehicle"
                resource="vehicles"
                value={criteria.vehicleId ?? ""}
                onChange={(v) => update("vehicleId", v)}
              />
              <SearchableSelect
                label="Vendor"
                resource="vendors"
                value={criteria.vendorId ?? ""}
                onChange={(v) => update("vendorId", v)}
              />
            </>
          )}
          {isAdmin(account) && (
            <SearchableSelect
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
          <TextField
            select
            size="small"
            label="Status"
            value={active}
            onChange={(e) => setActive(e.target.value)}
          >
            <MenuItem value="all">All statuses</MenuItem>
            {["IN_PROGRESS", "COMPLETED", "CANCELLED"].map((value) => (
              <MenuItem key={value} value={value}>
                {roleLabel(value)}
              </MenuItem>
            ))}
          </TextField>
        </div>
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
            <Table size="small" sx={{ minWidth: 760 }}>
              <TableHead>
                <TableRow>
                  {[
                    "Trip",
                    "Customer",
                    "Driver",
                    "Cab",
                    "Started",
                    "Status",
                    "Distance",
                  ].map((item) => (
                    <TableCell key={item}>{item}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((trip) => (
                  <TableRow key={trip.id}>
                    <TableCell>
                      <Button onClick={() => setSelected(trip.id)}>
                        {trip.tripId}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <Button
                        onClick={() => update("customerId", trip.customerId)}
                      >
                        {trip.customerNameSnapshot}
                      </Button>
                    </TableCell>
                    <TableCell>{trip.driverNameSnapshot}</TableCell>
                    <TableCell>{trip.vehicleNumberSnapshot}</TableCell>
                    <TableCell>{formatDate(trip.startTime, true)}</TableCell>
                    <TableCell>
                      <StatusChip value={trip.status} />
                    </TableCell>
                    <TableCell>
                      {trip.totalKm === undefined ? "—" : trip.totalKm + " km"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
        <Stack direction="row" justifyContent="flex-end" sx={{ p: 1 }}>
          <Button
            disabled={cursors.length <= 1 || list.isFetching}
            onClick={() => setPage({ key, cursors: cursors.slice(0, -1) })}
          >
            Previous
          </Button>
          <Button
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
        )}
      </Drawer>
    </>
  );
}
