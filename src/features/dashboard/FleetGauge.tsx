import type { CSSProperties } from "react";
import { Paper, Typography } from "@mui/material";
import { Car, ChevronRight, MapPin, MapPinCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import "./fleet-gauge.css";

// Round the observed value up to a readable scale, without inventing a target.
export function countScale(value: number) {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(10, value)));
  return Math.ceil(Math.max(10, value) / magnitude) * magnitude;
}

export function FleetGauge({
  variant,
  label,
  value,
  maximum,
  accent,
  icon: Icon,
  unit,
  selected,
  onClick,
}: {
  variant: "trips" | "kilometres" | "companies";
  label: string;
  value: number;
  maximum: number;
  accent: string;
  icon: LucideIcon;
  unit?: string;
  selected: boolean;
  onClick: () => void;
}) {
  const fraction = maximum > 0 ? Math.min(1, Math.max(0, value / maximum)) : 0;
  const style = {
    "--gauge-accent": accent,
    "--gauge-angle": `${fraction * 270 - 135}deg`,
    "--gauge-sweep": `${fraction * 270}deg`,
  } as CSSProperties;

  return (
    <Paper
      component="button"
      type="button"
      variant="outlined"
      className={`fleet-gauge-card fleet-gauge-${variant}`}
      style={style}
      onClick={onClick}
      aria-pressed={selected}
      aria-label={`${label}: ${value.toLocaleString("en-IN")}${unit ? ` ${unit}` : ""}, view details`}
    >
      <Typography component="span" className="fleet-gauge-label">
        <Icon size={17} aria-hidden="true" />
        {label}
      </Typography>
      <span className="fleet-gauge-dial" aria-hidden="true">
        <span className="fleet-gauge-face">
          {variant === "kilometres" ? (
            <>
              <span className="fleet-gauge-track" />
              {Array.from({ length: 31 }, (_, index) => (
                <span
                  key={index}
                  className={`fleet-gauge-tick${index % 5 === 0 ? " major" : ""}`}
                  style={{ transform: `rotate(${index * 9 - 135}deg)` }}
                />
              ))}
              <span className="fleet-gauge-needle" />
              <span className="fleet-gauge-hub" />
              <span className="fleet-gauge-zero">0</span>
              <span className="fleet-gauge-max">
                {maximum.toLocaleString("en-IN")}
              </span>
            </>
          ) : variant === "trips" ? (
            <span className="fleet-gauge-scene fleet-trip-scene">
              <span className="fleet-map-park fleet-map-park-north" />
              <span className="fleet-map-park fleet-map-park-south" />
              <span className="fleet-map-water" />
              <span className="fleet-map-avenue" />
              <span className="fleet-map-route fleet-map-route-first" />
              <span className="fleet-map-route fleet-map-route-middle" />
              <span className="fleet-map-route fleet-map-route-final" />
              <span className="fleet-map-label fleet-map-pickup-label">
                Pickup
              </span>
              <span className="fleet-map-label fleet-map-drop-label">Drop</span>
              <MapPin className="fleet-trip-start" strokeWidth={2.1} />
              <MapPinCheck
                className="fleet-trip-destination"
                strokeWidth={2.1}
              />
              <span className="fleet-trip-car">
                <Car strokeWidth={1.65} />
              </span>
            </span>
          ) : (
            <span className="fleet-gauge-scene fleet-company-scene">
              <span className="fleet-company-platform" />
              <span className="fleet-company-tower fleet-company-tower-left" />
              <span className="fleet-company-tower fleet-company-tower-right" />
              <span className="fleet-company-tower fleet-company-tower-main" />
            </span>
          )}
          <strong className="fleet-gauge-value">
            {value.toLocaleString("en-IN", { maximumFractionDigits: 3 })}
            {unit && <small className="fleet-gauge-unit"> {unit}</small>}
          </strong>
        </span>
      </span>
      <span className="fleet-gauge-link">
        View details <ChevronRight size={16} aria-hidden="true" />
      </span>
    </Paper>
  );
}
