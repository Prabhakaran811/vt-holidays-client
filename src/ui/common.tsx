import type { ReactNode } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Skeleton,
  Typography,
} from "@mui/material";
import { Inbox } from "lucide-react";
import { errorMessage } from "../api/api";
import { roleLabel } from "../api/session";

export function Brand({ small = false }: { small?: boolean }) {
  return (
    <div className={"brand " + (small ? "brand-small" : "")}>
      <span className="brand-logo">
        <img
          src={import.meta.env.BASE_URL + "branding/vt-holidays-logo.jpeg"}
          alt="VT Holidays logo"
        />
      </span>
      <span className="brand-wordmark">
        <strong>VT HOLIDAYS</strong>
        <small>TOURS AND TRAVELS</small>
      </span>
    </div>
  );
}
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <Typography variant="h4" component="h1">
          {title}
        </Typography>
        {description && (
          <Typography color="text.secondary" sx={{ mt: 0.55 }}>
            {description}
          </Typography>
        )}
      </div>
      {action}
    </header>
  );
}
export function DetailCard({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <Paper variant="outlined" className="surface-card">
      {title && (
        <Typography variant="h6" component="h2" sx={{ mb: 2 }}>
          {title}
        </Typography>
      )}
      {children}
    </Paper>
  );
}
export function EmptyState({
  title = "No records found",
  detail = "Try changing your filters or clearing the search.",
}: {
  title?: string;
  detail?: string;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Inbox size={22} />
      </span>
      <strong>{title}</strong>
      <Typography variant="body2" color="text.secondary">
        {detail}
      </Typography>
    </div>
  );
}
export function ErrorState({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  return (
    <Alert
      severity="error"
      action={
        retry && (
          <Button size="small" color="inherit" onClick={retry}>
            Retry
          </Button>
        )
      }
    >
      {errorMessage(error)}
    </Alert>
  );
}
export function LoadingSkeleton() {
  return (
    <Box
      aria-busy="true"
      aria-label="Loading records"
      sx={{ display: "grid", gap: 1, p: 2 }}
    >
      {[0, 1, 2, 3].map((row) => (
        <Skeleton key={row} variant="rounded" height={38} />
      ))}
    </Box>
  );
}
export function StatusChip({ value }: { value: string | boolean }) {
  const label =
    typeof value === "boolean"
      ? value
        ? "Active"
        : "Inactive"
      : roleLabel(value);
  const colors =
    label === "Available" || label === "Active"
      ? ["#E5F5ED", "#116342"]
      : label === "Assigned"
        ? ["#EAF3FF", "#064BA7"]
        : label === "Maintenance" || label === "Password change required"
          ? ["#FFF3DE", "#905306"]
          : ["#EDF1F6", "#475569"];
  return (
    <Chip
      size="small"
      label={label}
      sx={{
        bgcolor: colors[0],
        color: colors[1],
        fontWeight: 650,
        fontSize: ".73rem",
        borderRadius: "999px",
      }}
    />
  );
}
export function ProfileAvatar({ name }: { name: string }) {
  return (
    <Avatar
      aria-hidden="true"
      sx={{
        width: 36,
        height: 36,
        bgcolor: "#EAF3FF",
        color: "#064BA7",
        fontSize: ".79rem",
        fontWeight: 700,
      }}
    >
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0])
        .join("")
        .toUpperCase()}
    </Avatar>
  );
}
export function ConfirmDialog({
  title,
  children,
  confirm,
  onClose,
  onConfirm,
  busy,
  error,
  danger,
}: {
  title: string;
  children: ReactNode;
  confirm: string;
  onClose: () => void;
  onConfirm: () => void;
  busy: boolean;
  error?: unknown;
  danger?: boolean;
}) {
  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="confirm-title"
    >
      <DialogTitle id="confirm-title">{title}</DialogTitle>
      <DialogContent>
        {children}
        {error !== undefined && (
          <Box sx={{ mt: 2 }}>
            <ErrorState error={error} />
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color={danger ? "error" : "primary"}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Saving…" : confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
export function formatDate(value?: string | null, withTime = false) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        ...(withTime
          ? { timeStyle: "short" as const, timeZone: "Asia/Kolkata" }
          : { timeZone: "UTC" }),
      }).format(date);
}
