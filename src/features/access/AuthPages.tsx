import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
} from "@mui/material";
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { useForm } from "react-hook-form";
import {
  Link,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { z } from "zod";
import { toast } from "sonner";
import { api, errorMessage, failure } from "../../api/api";
import { useAppDispatch, useAppSelector } from "../../api/store";
import { session } from "../../api/session";
import { Brand, DetailCard, PageHeader } from "../../ui/common";

export const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Enter at least 3 characters.")
    .max(64)
    .regex(
      /^[a-z0-9._-]+$/i,
      "Use letters, numbers, periods, underscores or hyphens.",
    ),
  password: z
    .string()
    .min(1, "Enter your password.")
    .refine(
      (s) => new TextEncoder().encode(s).length <= 72,
      "Password is too long.",
    ),
});
type LoginValues = z.input<typeof loginSchema>;

export function LoginPage() {
  const auth = useAppSelector((s) => s.session);
  const [signIn, login] = api.useLoginMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginValues>({ defaultValues: { username: "", password: "" } });
  const [show, setShow] = useState(false);
  const location = useLocation();
  const requested =
    typeof location.state?.from === "string" &&
    location.state.from.startsWith("/") &&
    !location.state.from.startsWith("//") &&
    !/^\/(login|change-password)\/?$/i.test(location.state.from)
      ? location.state.from
      : "/";
  if (auth.status === "ready")
    return (
      <Navigate
        to={auth.user?.mustChangePassword ? "/change-password" : requested}
        replace
      />
    );
  const submit = handleSubmit(async (values) => {
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues)
        if (issue.path[0] === "username" || issue.path[0] === "password")
          setError(issue.path[0], { message: issue.message });
      return;
    }
    try {
      await signIn(parsed.data).unwrap();
    } catch (error) {
      for (const detail of failure(error).details ?? []) {
        const key = detail.field.replace("body.", "");
        if (key === "username" || key === "password")
          setError(key, { message: detail.message });
      }
    }
  });
  return (
    <main className="login-layout">
      <section className="login-brand-panel" aria-label="VT Holidays">
        <Brand />
        <div className="login-intro">
          <Typography component="h1">
            Transport
            <br />
            Management System
          </Typography>
          <p>
            Manage your teams, vehicles and daily fleet operations in one place.
          </p>
        </div>
        <svg
          className="route-art"
          viewBox="0 0 620 320"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id="grid"
              width="34"
              height="34"
              patternUnits="userSpaceOnUse"
            >
              <path d="M34 0H0v34" stroke="#96C5F9" strokeOpacity=".14" />
            </pattern>
          </defs>
          <rect width="620" height="320" fill="url(#grid)" />
          <path
            d="M-40 242h189c45 0 57-28 57-59v-34c0-42 20-60 62-60h125c39 0 53-14 53-49V-20M427 320v-42c0-34 14-52 52-52h151M-30 126h102c36 0 58-21 58-57V-10M301 350v-79c0-22 13-37 36-37h38"
            stroke="#96C5F9"
            strokeOpacity=".24"
            strokeWidth="2"
          />
          <path
            d="M-40 242h189c45 0 57-28 57-59v-34c0-42 20-60 62-60h125"
            stroke="#96C5F9"
            strokeWidth="2"
            strokeDasharray="5 9"
            strokeOpacity=".72"
          />
          <circle
            cx="149"
            cy="242"
            r="8"
            fill="#082C5C"
            stroke="#96C5F9"
            strokeWidth="2"
          />
          <circle cx="393" cy="89" r="9" fill="#96C5F9" />
          <circle
            cx="393"
            cy="89"
            r="18"
            stroke="#96C5F9"
            strokeOpacity=".42"
          />
        </svg>
        <Typography variant="body2" className="login-brand-foot">
          VT HOLIDAYS <span> / </span> FLEET OPERATIONS
        </Typography>
      </section>
      <section className="login-form-panel">
        <div className="login-form-wrap">
          <div className="login-lock">
            <LockKeyhole size={23} />
          </div>
          <Typography variant="h4" component="h2">
            Welcome Back
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 3.5 }}>
            Sign in to your transport workspace.
          </Typography>
          <Box
            component="form"
            onSubmit={submit}
            noValidate
            sx={{ display: "grid", gap: 2 }}
          >
            {auth.expired && (
              <Alert severity="info">
                Your session expired. Sign in to continue.
              </Alert>
            )}
            {login.error && (
              <Alert severity="error">{errorMessage(login.error)}</Alert>
            )}
            <TextField
              label="Username"
              placeholder="Enter your username"
              autoComplete="username"
              {...register("username")}
              error={!!errors.username}
              helperText={errors.username?.message}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <UserRound size={17} />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              label="Password"
              placeholder="Enter your password"
              autoComplete="current-password"
              type={show ? "text" : "password"}
              {...register("password")}
              error={!!errors.password}
              helperText={errors.password?.message}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockKeyhole size={17} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        edge="end"
                        aria-label={show ? "Hide password" : "Show password"}
                        onClick={() => setShow(!show)}
                      >
                        {show ? <EyeOff size={18} /> : <Eye size={18} />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={login.isLoading}
              endIcon={<ArrowRight size={17} />}
              sx={{ mt: 0.6, minHeight: 49 }}
            >
              {login.isLoading ? "Signing in…" : "Sign In"}
            </Button>
          </Box>
        </div>
        <Typography
          variant="body2"
          color="text.secondary"
          className="login-footer"
        >
          VT Holidays · Tours and Travels
        </Typography>
      </section>
    </main>
  );
}

export function ProtectedRoute({
  allowForced = false,
}: {
  allowForced?: boolean;
}) {
  const auth = useAppSelector((s) => s.session);
  const location = useLocation();
  if (auth.status !== "ready" || !auth.user)
    return (
      <Navigate
        to="/login"
        replace
        state={allowForced ? undefined : { from: location.pathname }}
      />
    );
  if (auth.user.mustChangePassword && !allowForced)
    return <Navigate to="/change-password" replace />;
  return <Outlet />;
}

export function PasswordPage() {
  const account = useAppSelector((s) => s.session.user);
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [change, result] = api.useChangePasswordMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<{
    currentPassword: string;
    newPassword: string;
    confirm: string;
  }>();
  const submit = handleSubmit(
    async ({ currentPassword, newPassword, confirm }) => {
      if (
        [...newPassword].length < 12 ||
        new TextEncoder().encode(newPassword).length > 72
      ) {
        setError("newPassword", {
          message: "Use at least 12 characters and at most 72 UTF-8 bytes.",
        });
        return;
      }
      if (currentPassword === newPassword) {
        setError("newPassword", { message: "Choose a different password." });
        return;
      }
      if (confirm !== newPassword) {
        setError("confirm", { message: "The passwords do not match." });
        return;
      }
      try {
        await change({ currentPassword, newPassword }).unwrap();
        dispatch(session.actions.clear(false));
        dispatch(api.util.resetApiState());
        toast.success("Password changed. Sign in with your new password.");
        navigate("/login", { replace: true });
      } catch (error) {
        for (const entry of failure(error).details ?? []) {
          if (entry.field === "body.currentPassword")
            setError("currentPassword", { message: entry.message });
          if (entry.field === "body.newPassword")
            setError("newPassword", { message: entry.message });
        }
      }
    },
  );
  return (
    <Box className="standalone-page">
      <PageHeader
        title="Change password"
        description={
          account?.mustChangePassword
            ? "Set a new password before opening your workspace."
            : "Update the password for your VT Holidays account."
        }
        action={
          !account?.mustChangePassword && (
            <Button component={Link} to="/" variant="outlined">
              Back to dashboard
            </Button>
          )
        }
      />
      <DetailCard>
        <Box
          component="form"
          onSubmit={submit}
          noValidate
          sx={{ display: "grid", gap: 2, maxWidth: 500 }}
        >
          {result.error && (
            <Alert severity="error">{errorMessage(result.error)}</Alert>
          )}
          <TextField
            label="Current password"
            type="password"
            autoComplete="current-password"
            {...register("currentPassword", {
              required: "Enter your current password.",
            })}
            error={!!errors.currentPassword}
            helperText={errors.currentPassword?.message}
          />
          <TextField
            label="New password"
            type="password"
            autoComplete="new-password"
            {...register("newPassword", { required: "Enter a new password." })}
            error={!!errors.newPassword}
            helperText={
              errors.newPassword?.message ?? "At least 12 characters."
            }
          />
          <TextField
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            {...register("confirm", { required: "Confirm your new password." })}
            error={!!errors.confirm}
            helperText={errors.confirm?.message}
          />
          <Button
            variant="contained"
            type="submit"
            disabled={result.isLoading}
            sx={{ justifySelf: "start" }}
          >
            {result.isLoading ? "Updating…" : "Update password"}
          </Button>
          {account?.mustChangePassword && <SignOutButton />}
        </Box>
      </DetailCard>
    </Box>
  );
}

export function SignOutButton() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [logout, state] = api.useLogoutMutation();
  return (
    <Button
      onClick={async () => {
        try {
          await logout().unwrap();
        } catch (error) {
          if (
            typeof error !== "object" ||
            !error ||
            !("status" in error) ||
            error.status !== 401
          ) {
            toast.error(errorMessage(error));
            return;
          }
        }
        dispatch(session.actions.clear(false));
        dispatch(api.util.resetApiState());
        navigate("/login", { replace: true });
      }}
      disabled={state.isLoading}
      color="inherit"
      sx={{ justifyContent: "flex-start", minHeight: 36 }}
    >
      {state.isLoading ? "Signing out…" : "Sign out"}
    </Button>
  );
}

export function Unauthorized() {
  return (
    <>
      <PageHeader
        title="Access unavailable"
        description="This page is outside your current workspace permissions."
      />
      <Button component={Link} to="/" variant="contained">
        Back to dashboard
      </Button>
    </>
  );
}
