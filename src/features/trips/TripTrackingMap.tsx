import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Paper, Stack, Typography } from "@mui/material";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { api } from "../../api/api";
import { useAppDispatch } from "../../api/store";
import type { DigitalTrip, Params, RoutePosition } from "../../api/types";
import { formatDate } from "../../ui/common";

type Coordinate = { latitude: number; longitude: number };
type Pin = Coordinate & { label: string; color: string };
type TrackSample = Coordinate & { capturedAt: string };

function MapCanvas({
  pins,
  track = [],
}: {
  pins: Pin[];
  track?: TrackSample[];
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);
  const fittedRoute = useRef(false);
  const bounds = useRef<L.LatLngBounds | null>(null);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, {
      scrollWheelZoom: false,
    }).setView([20.5937, 78.9629], 5);
    const tiles = L.tileLayer(
      import.meta.env.VITE_MAP_TILE_URL ||
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          import.meta.env.VITE_MAP_ATTRIBUTION ||
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    ).addTo(instance);
    tiles.on("tileerror", () => setTileError(true));
    tiles.on("tileload", () => setTileError(false));
    map.current = instance;
    layer.current = L.layerGroup().addTo(instance);
    const observer = new ResizeObserver(() =>
      instance.invalidateSize({ pan: false }),
    );
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      instance.remove();
      layer.current = null;
      map.current = null;
      fitted.current = false;
      fittedRoute.current = false;
    };
  }, []);

  useEffect(() => {
    if (!layer.current || !map.current) return;
    layer.current.clearLayers();
    const coords: L.LatLngExpression[] = [];
    let segment: L.LatLngExpression[] = [];
    let previousTime: number | undefined;
    const drawSegment = () => {
      if (segment.length > 1)
        L.polyline(segment, { color: "#0864d8", weight: 5 }).addTo(
          layer.current!,
        );
      segment = [];
    };
    for (const sample of track) {
      const time = Date.parse(sample.capturedAt);
      if (previousTime !== undefined && time - previousTime > 120_000)
        drawSegment();
      const point: L.LatLngExpression = [sample.latitude, sample.longitude];
      coords.push(point);
      segment.push(point);
      previousTime = time;
    }
    drawSegment();
    for (const pin of pins) {
      const point: L.LatLngExpression = [pin.latitude, pin.longitude];
      coords.push(point);
      const label = document.createElement("span");
      label.textContent = pin.label;
      L.circleMarker(point, {
        radius: 8,
        color: "#fff",
        weight: 3,
        fillColor: pin.color,
        fillOpacity: 1,
      })
        .bindTooltip(label)
        .addTo(layer.current);
    }
    if (coords.length) {
      bounds.current = L.latLngBounds(coords);
      if (!fitted.current || (track.length > 0 && !fittedRoute.current)) {
        map.current.fitBounds(bounds.current, {
          padding: [28, 28],
          maxZoom: 15,
        });
        fitted.current = true;
        fittedRoute.current = track.length > 0;
      }
    } else {
      bounds.current = null;
      fitted.current = false;
      fittedRoute.current = false;
    }
  }, [pins, track]);

  return (
    <Box>
      {tileError && (
        <Alert severity="warning" sx={{ mb: 1 }}>
          Map tiles are temporarily unavailable. GPS points remain visible.
        </Alert>
      )}
      <Box
        ref={container}
        aria-label="Vehicle location map"
        role="region"
        sx={{
          height: { xs: 300, md: 360 },
          borderRadius: 2,
          overflow: "hidden",
          isolation: "isolate",
          bgcolor: "#e3eaf2",
          "& .leaflet-control-attribution": {
            marginRight: "10px",
            marginBottom: "4px",
            borderRadius: "4px",
          },
        }}
      />
      <Button
        size="small"
        onClick={() => {
          if (bounds.current)
            map.current?.fitBounds(bounds.current, {
              padding: [28, 28],
              maxZoom: 15,
            });
        }}
      >
        Fit map
      </Button>
    </Box>
  );
}

export function TripRouteMap({ trip }: { trip: DigitalTrip }) {
  const dispatch = useAppDispatch();
  const [points, setPoints] = useState<RoutePosition[]>([]);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let disposed = false,
      busy = false;
    let cursor: string | undefined;
    async function fetchPoints() {
      if (busy || disposed) return;
      busy = true;
      try {
        do {
          const data = await dispatch(
            api.endpoints.tripRoute.initiate(
              { id: trip.id, cursor },
              { subscribe: false, forceRefetch: true },
            ),
          ).unwrap();
          if (disposed) return;
          setPoints((previous) => [...previous, ...data.items]);
          cursor = data.lastCursor ?? undefined;
          if (!data.nextCursor) break;
        } while (!disposed);
        setError(false);
      } catch {
        if (!disposed) setError(true);
      } finally {
        busy = false;
        if (!disposed) setLoading(false);
      }
    }
    void fetchPoints();
    const timer = window.setInterval(() => void fetchPoints(), 30_000);
    return () => {
      disposed = true;
      window.clearInterval(timer);
    };
  }, [dispatch, trip.id]);
  const sorted = [...points].sort((a, b) =>
    a.capturedAt.localeCompare(b.capturedAt),
  );
  const latest = sorted.at(-1);
  const pins: Pin[] = [
    ...(trip.startLocation
      ? [{ ...trip.startLocation, label: "Trip start", color: "#16845b" }]
      : []),
    ...(trip.endLocation
      ? [{ ...trip.endLocation, label: "Trip end", color: "#d97706" }]
      : []),
    ...(latest && !trip.endLocation
      ? [
          {
            ...latest,
            label: "Latest GPS · " + formatDate(latest.capturedAt, true),
            color: "#0864d8",
          },
        ]
      : []),
  ];
  const samples: TrackSample[] = [
    ...(trip.startLocation
      ? [{ ...trip.startLocation, capturedAt: trip.startTime }]
      : []),
    ...sorted,
    ...(trip.endLocation && trip.endTime
      ? [{ ...trip.endLocation, capturedAt: trip.endTime }]
      : []),
  ];
  return (
    <Stack spacing={1} sx={{ mb: 2 }}>
      <Typography variant="h6">Recorded route</Typography>
      {error && (
        <Alert severity="error">
          Could not load GPS points. The map will retry automatically.
        </Alert>
      )}
      {loading ? (
        <Typography color="text.secondary">Loading GPS route…</Typography>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {sorted.length
            ? sorted.length +
              " GPS samples · latest " +
              formatDate(latest?.capturedAt, true)
            : "No intermediate GPS samples received yet."}
        </Typography>
      )}
      <MapCanvas pins={pins} track={sorted.length ? samples : []} />
    </Stack>
  );
}

export function LiveTracking({
  own,
  params,
  openTrip,
}: {
  own: boolean;
  params: Params;
  openTrip: (id: string) => void;
}) {
  const [page, setPage] = useState<{
    key: string;
    cursors: (string | undefined)[];
  }>({ key: "", cursors: [undefined] });
  const key = JSON.stringify(params);
  const cursors = page.key === key ? page.cursors : [undefined];
  const query = api.useLiveTripsQuery(
    { own, params: { ...params, limit: 100, cursor: cursors.at(-1) } },
    { pollingInterval: 15_000 },
  );
  const rows = query.currentData?.items ?? [];
  const pins: Pin[] = rows.map((row) => ({
    ...row.position,
    label: row.vehicleNumberSnapshot + " · " + row.driverNameSnapshot,
    color:
      row.positionSource === "START" ||
      Date.now() - Date.parse(row.position.capturedAt) > 90_000
        ? "#8795a8"
        : "#0864d8",
  }));
  return (
    <Paper sx={{ p: 2, mb: 2 }}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{ mb: 1 }}
      >
        <Typography variant="h6">Live vehicles</Typography>
        <Typography variant="body2" color="text.secondary">
          {rows.length} vehicles on this page · refreshes every 15s
        </Typography>
      </Stack>
      {query.isError && (
        <Alert
          severity="error"
          action={<Button onClick={query.refetch}>Retry</Button>}
        >
          Could not load live positions.
        </Alert>
      )}
      {!query.isFetching && !rows.length && !query.isError && (
        <Typography color="text.secondary" sx={{ mb: 1 }}>
          No active trips match the current filters.
        </Typography>
      )}
      <MapCanvas pins={pins} />
      <Stack spacing={0.5}>
        {rows.map((row) => (
          <Stack
            direction="row"
            key={row.id}
            justifyContent="space-between"
            alignItems="center"
          >
            <Button onClick={() => openTrip(row.id)}>
              {row.vehicleNumberSnapshot} · {row.driverNameSnapshot}
            </Button>
            <Typography variant="caption" color="text.secondary">
              {row.positionSource === "START"
                ? "Start position only"
                : Date.now() - Date.parse(row.position.capturedAt) > 90_000
                  ? "Last seen"
                  : "Updated"}{" "}
              {formatDate(row.position.capturedAt, true)}
            </Typography>
          </Stack>
        ))}
      </Stack>
      <Stack direction="row" justifyContent="flex-end">
        <Button
          disabled={cursors.length <= 1}
          onClick={() => setPage({ key, cursors: cursors.slice(0, -1) })}
        >
          Previous
        </Button>
        <Button
          disabled={!query.currentData?.nextCursor}
          onClick={() =>
            setPage({
              key,
              cursors: [...cursors, query.currentData?.nextCursor ?? undefined],
            })
          }
        >
          Next
        </Button>
      </Stack>
    </Paper>
  );
}
