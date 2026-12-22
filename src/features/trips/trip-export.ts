import type { Row } from "write-excel-file/browser";
import type { DigitalTrip } from "../../api/types";
import { formatDate } from "../../ui/common";

export async function downloadTripsExcel(trips: DigitalTrip[]) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const columns = [
    "Trip ID",
    "Customer",
    "Driver",
    "Vehicle",
    "Status",
    "Trip type",
    "Start time (IST)",
    "End time (IST)",
    "Start KM",
    "End KM",
    "Odometer distance (km)",
    "GPS straight-line distance (km)",
  ];
  const rows: Row[] = [
    columns.map((value) => ({
      value,
      type: String,
      fontWeight: "bold",
      color: "#FFFFFF",
      backgroundColor: "#153B72",
    })),
  ];
  for (const trip of trips) {
    rows.push([
      trip.tripId,
      trip.customerNameSnapshot,
      trip.driverNameSnapshot,
      trip.vehicleNumberSnapshot,
      trip.status,
      trip.tripType,
      formatDate(trip.startTime, true),
      trip.endTime ? formatDate(trip.endTime, true) : null,
      trip.startKm,
      trip.endKm,
      trip.totalKm,
      trip.gpsDistanceKm,
    ]);
  }
  await writeExcelFile(rows, {
    sheet: "Trips",
    columns: columns.map((label) => ({
      width: Math.max(label.length + 3, 17),
    })),
  }).toFile("trips-" + new Date().toISOString().slice(0, 10) + ".xlsx");
}
