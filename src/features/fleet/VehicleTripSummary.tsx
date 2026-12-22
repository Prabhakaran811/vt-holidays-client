import { useState } from "react";
import {
  Box,
  Button,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { Gauge, Route } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../api/api";
import {
  DetailCard,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "../../ui/common";

const formatNumber = (value: number) =>
  value.toLocaleString("en-IN", { maximumFractionDigits: 3 });

export function VehicleTripSummary({
  vehicleId,
  vendorId,
  own,
}: {
  vehicleId: string;
  vendorId?: string;
  own: boolean;
}) {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const query = api.useTripDashboardQuery({
    own,
    params: { vehicleId, vendorId, limit: 20, cursor: cursors.at(-1) },
  });
  const totals = query.currentData ?? query.data;
  const companies = query.currentData?.companies;

  return (
    <DetailCard title="Vehicle trip summary">
      {query.error ? (
        <ErrorState error={query.error} retry={query.refetch} />
      ) : !totals ? (
        <LoadingSkeleton />
      ) : (
        <>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            gap={1.5}
            sx={{ mb: 2 }}
          >
            {[
              {
                label: "Overall trips",
                value: formatNumber(totals.totalTrips),
                Icon: Route,
              },
              {
                label: "Overall KM",
                value: `${formatNumber(totals.totalKm)} km`,
                Icon: Gauge,
              },
            ].map(({ label, value, Icon }) => (
              <Paper key={label} variant="outlined" sx={{ flex: 1, p: 1.5 }}>
                <Stack
                  direction="row"
                  alignItems="center"
                  gap={0.75}
                  color="text.secondary"
                >
                  <Icon size={17} aria-hidden="true" />
                  <Typography variant="body2">{label}</Typography>
                </Stack>
                <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
                  {value}
                </Typography>
              </Paper>
            ))}
          </Stack>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.75 }}>
            Company-wise trips and distance
          </Typography>
          {!companies ? (
            <LoadingSkeleton />
          ) : !companies.items.length ? (
            <EmptyState
              title="No trips recorded for this vehicle"
              detail="Company totals will appear when trips are recorded."
            />
          ) : (
            <Box sx={{ overflowX: "auto" }}>
              <Table
                size="small"
                aria-label="Vehicle company-wise trip totals"
                sx={{ minWidth: 360 }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>Company</TableCell>
                    <TableCell align="right">No. of trips</TableCell>
                    <TableCell align="right">Total KM</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {companies.items.map((company) => {
                    const criteria = new URLSearchParams({
                      vehicleId,
                      customerId: company.customerId,
                    });
                    if (vendorId) criteria.set("vendorId", vendorId);
                    return (
                      <TableRow key={company.customerId}>
                        <TableCell>
                          <Link
                            className="record-link"
                            to={"/trips?" + criteria.toString()}
                          >
                            {company.customerName}
                          </Link>
                        </TableCell>
                        <TableCell align="right">
                          {formatNumber(company.totalTrips)}
                        </TableCell>
                        <TableCell align="right">
                          {formatNumber(company.totalKm)} km
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Box>
          )}
          {(cursors.length > 1 || companies?.nextCursor) && (
            <Stack
              direction="row"
              justifyContent="flex-end"
              className="table-pagination"
              sx={{ mt: 0.5 }}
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
                disabled={!companies?.nextCursor || query.isFetching}
                onClick={() =>
                  companies?.nextCursor &&
                  setCursors([...cursors, companies.nextCursor])
                }
              >
                Next
              </Button>
            </Stack>
          )}
        </>
      )}
    </DetailCard>
  );
}
