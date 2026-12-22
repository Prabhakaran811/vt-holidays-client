import { useEffect, useRef, useState, type RefObject } from "react";
import {
  Alert,
  Box,
  Button,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { skipToken } from "@reduxjs/toolkit/query";
import { Building2, CalendarDays, Gauge, Route } from "lucide-react";
import { api } from "../../api/api";
import type { TripCompanySummary } from "../../api/types";
import { useWorkspace } from "../../ui/Shell";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  StatusChip,
  formatDate,
} from "../../ui/common";
import { countScale, FleetGauge } from "./FleetGauge";

type DateRange = { from: string; to: string };
type Detail = {
  kind: "trips" | "kilometres" | "companies";
  company?: TripCompanySummary;
};
const pageSize = 20;
const number = (value: number) =>
  value.toLocaleString("en-IN", { maximumFractionDigits: 3 });

function currentMonth(): DateRange {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  return {
    from: `${today.slice(0, 7)}-01`,
    to: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10),
  };
}

function DashboardDetails({
  range,
  own,
  vendorId,
  detailRef,
  detail,
  onSelect,
  onClose,
}: {
  range: DateRange;
  own: boolean;
  vendorId?: string;
  detailRef: RefObject<HTMLDivElement | null>;
  detail: Detail;
  onSelect: (detail: Detail) => void;
  onClose: () => void;
}) {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const companyView = detail.kind === "companies";
  const params = {
    ...range,
    vendorId,
    limit: pageSize,
    cursor: cursors.at(-1),
  };
  const companies = api.useTripDashboardQuery(
    companyView ? { own, params } : skipToken,
  );
  const trips = api.useDigitalTripsQuery(
    companyView
      ? skipToken
      : { own, params: { ...params, customerId: detail.company?.customerId } },
  );
  const query = companyView ? companies : trips;
  const companyPage = companies.currentData?.companies;
  const tripPage = trips.currentData;
  const page = companyView ? companyPage : tripPage;
  const title =
    detail.company?.customerName ??
    (companyView
      ? "Company details"
      : detail.kind === "kilometres"
        ? "Kilometre details"
        : "Trip details");
  return (
    <Paper
      ref={detailRef}
      variant="outlined"
      sx={{ overflow: "hidden", mt: 2, scrollMarginTop: "90px" }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        gap={1}
        sx={{ px: 2, py: 1.5 }}
      >
        <Typography variant="h6">{title}</Typography>
        <Stack direction="row" gap={1}>
          {detail.company && (
            <Button
              size="small"
              onClick={() => onSelect({ kind: "companies" })}
            >
              Back to companies
            </Button>
          )}
          <Button size="small" onClick={onClose}>
            Close details
          </Button>
        </Stack>
      </Stack>
      {query.error ? (
        <ErrorState error={query.error} retry={query.refetch} />
      ) : !page && query.isFetching ? (
        <LoadingSkeleton />
      ) : !page?.items.length ? (
        <EmptyState
          title={
            companyView
              ? "No companies in this date range"
              : "No trips in this date range"
          }
        />
      ) : (
        <Box sx={{ overflowX: "auto" }}>
          {companyView ? (
            <Table aria-label="Company details" sx={{ minWidth: 380 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Company</TableCell>
                  <TableCell align="right">Total trips</TableCell>
                  <TableCell align="right">Total KM</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {companyPage?.items.map((company) => (
                  <TableRow key={company.customerId}>
                    <TableCell>
                      <Button
                        size="small"
                        sx={{ textAlign: "left", px: 0 }}
                        onClick={() => onSelect({ kind: "trips", company })}
                      >
                        {company.customerName}
                      </Button>
                    </TableCell>
                    <TableCell align="right">
                      {number(company.totalTrips)}
                    </TableCell>
                    <TableCell align="right">
                      {number(company.totalKm)} km
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Table aria-label={title} sx={{ minWidth: 1100 }}>
              <TableHead>
                <TableRow>
                  {[
                    "Trip",
                    "Company",
                    "Driver",
                    "Vehicle",
                    "Started (IST)",
                    "Ended (IST)",
                    "Type",
                    "Status",
                    "Start KM",
                    "End KM",
                    "Total KM",
                    "GPS distance",
                  ].map((label) => (
                    <TableCell key={label}>{label}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {tripPage?.items.map((trip) => (
                  <TableRow key={trip.id}>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {trip.tripId}
                    </TableCell>
                    <TableCell>{trip.customerNameSnapshot}</TableCell>
                    <TableCell>{trip.driverNameSnapshot}</TableCell>
                    <TableCell>{trip.vehicleNumberSnapshot}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {formatDate(trip.startTime, true)}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {formatDate(trip.endTime, true)}
                    </TableCell>
                    <TableCell>{trip.tripType ?? "—"}</TableCell>
                    <TableCell>
                      <StatusChip value={trip.status} />
                    </TableCell>
                    <TableCell>{number(trip.startKm)}</TableCell>
                    <TableCell>
                      {trip.endKm === undefined ? "—" : number(trip.endKm)}
                    </TableCell>
                    <TableCell>
                      {trip.totalKm === undefined ? "—" : number(trip.totalKm)}
                    </TableCell>
                    <TableCell>
                      {trip.gpsDistanceKm === undefined
                        ? "—"
                        : number(trip.gpsDistanceKm) + " km"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Box>
      )}
      <Stack
        direction="row"
        justifyContent="flex-end"
        className="table-pagination"
        sx={{ p: 1 }}
      >
        <Button
          size="small"
          disabled={cursors.length < 2 || query.isFetching}
          onClick={() => setCursors(cursors.slice(0, -1))}
        >
          Previous
        </Button>
        <Button
          size="small"
          disabled={!page?.nextCursor || query.isFetching}
          onClick={() =>
            page?.nextCursor && setCursors([...cursors, page.nextCursor])
          }
        >
          Next
        </Button>
      </Stack>
    </Paper>
  );
}

export function Dashboard() {
  const { workspace, account } = useWorkspace();
  const own = workspace === "driver";
  const vendorId =
    workspace === "vendor"
      ? (account.profiles?.vendorId ?? undefined)
      : undefined;
  const [range, setRange] = useState(currentMonth);
  const [detail, setDetail] = useState<Detail>();
  const detailRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (detail)
      detailRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }, [detail]);
  const invalid = !range.from || !range.to || range.from > range.to;
  const summary = api.useTripDashboardQuery(
    !workspace || invalid
      ? skipToken
      : { own, params: { ...range, vendorId, limit: pageSize } },
  );
  const totals = summary.currentData;
  const gauges = totals
    ? ([
        {
          kind: "trips",
          label: "Total trips",
          value: totals.totalTrips,
          accent: "#71b8ff",
          icon: Route,
        },
        {
          kind: "kilometres",
          label: "Total KM",
          value: totals.totalKm,
          accent: "#55e0a3",
          icon: Gauge,
          unit: "km",
        },
        {
          kind: "companies",
          label: "Total companies",
          value: totals.totalCompanies,
          accent: "#ffc16b",
          icon: Building2,
        },
      ] as const)
    : [];
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Trip totals, recorded kilometres and companies with trips in the selected period."
      />
      {!workspace ? (
        <Alert severity="info">
          This account does not have an active fleet profile.
        </Alert>
      ) : (
        <>
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              alignItems={{ xs: "stretch", sm: "center" }}
              gap={1.5}
            >
              <Stack direction="row" alignItems="center" gap={1}>
                <CalendarDays size={18} />
                <Typography variant="subtitle2" fontWeight={700}>
                  Date range
                </Typography>
              </Stack>
              <TextField
                type="date"
                label="From"
                size="small"
                value={range.from}
                onChange={(event) =>
                  setRange({ ...range, from: event.target.value })
                }
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                type="date"
                label="To"
                size="small"
                value={range.to}
                onChange={(event) =>
                  setRange({ ...range, to: event.target.value })
                }
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <Button
                variant="outlined"
                size="small"
                onClick={() => setRange(currentMonth())}
              >
                Current month
              </Button>
            </Stack>
          </Paper>
          {invalid ? (
            <Alert severity="warning">Select a valid start and end date.</Alert>
          ) : summary.error ? (
            <ErrorState error={summary.error} retry={summary.refetch} />
          ) : !totals ? (
            <LoadingSkeleton />
          ) : (
            <>
              <section
                aria-label="Trip dashboard totals"
                className="metric-grid"
              >
                {gauges.map(
                  ({ kind, label, value, accent, icon, ...options }) => (
                    <FleetGauge
                      key={kind}
                      variant={kind}
                      label={label}
                      value={value}
                      maximum={countScale(value)}
                      accent={accent}
                      icon={icon}
                      unit={"unit" in options ? options.unit : undefined}
                      selected={detail?.kind === kind}
                      onClick={() => setDetail({ kind })}
                    />
                  ),
                )}
              </section>
              <Typography color="text.secondary" variant="body2">
                Companies are counted once per customer record with trips in the
                selected dates. Select a gauge to view details.
              </Typography>
              {detail && (
                <DashboardDetails
                  key={`${own}-${vendorId ?? ""}-${range.from}-${range.to}-${detail.kind}-${detail.company?.customerId ?? ""}`}
                  range={range}
                  own={own}
                  vendorId={vendorId}
                  detailRef={detailRef}
                  detail={detail}
                  onSelect={setDetail}
                  onClose={() => setDetail(undefined)}
                />
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
