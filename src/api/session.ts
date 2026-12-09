import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Account, Role } from "./types";

export type Workspace = "management" | "vendor" | "driver";
export type Session = {
  status: "starting" | "ready" | "signed-out" | "unavailable";
  user: Account | null;
  accessToken: string | null;
  expired: boolean;
};
const initialState: Session = {
  status: "starting",
  user: null,
  accessToken: null,
  expired: false,
};
export const session = createSlice({
  name: "session",
  initialState,
  reducers: {
    ready: (
      state,
      action: PayloadAction<{ user: Account; accessToken: string }>,
    ) => {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.status = "ready";
      state.expired = false;
    },
    token: (state, action: PayloadAction<string>) => {
      state.accessToken = action.payload;
    },
    user: (state, action: PayloadAction<Account>) => {
      state.user = action.payload;
    },
    clear: (_state, action: PayloadAction<boolean>): Session => ({
      ...initialState,
      status: "signed-out",
      expired: action.payload,
    }),
    unavailable: (): Session => ({ ...initialState, status: "unavailable" }),
  },
});
export const identity = (account: Account): readonly Role[] =>
  account.roles?.length ? account.roles : [account.role];
export const isAdmin = (account: Account) =>
  identity(account).some((role) => role === "SUPER_ADMIN" || role === "ADMIN");
export function workspaces(account: Account): Workspace[] {
  const roles = identity(account);
  const result: Workspace[] = [];
  if (
    isAdmin(account) ||
    (roles.includes("TRANSPORT_MANAGER") && account.profiles?.managerId)
  )
    result.push("management");
  if (roles.includes("VENDOR") && account.profiles?.vendorId)
    result.push("vendor");
  if (roles.includes("DRIVER") && account.profiles?.driverId)
    result.push("driver");
  return result;
}
export const workspaceName: Record<Workspace, string> = {
  management: "Management",
  vendor: "Vendor",
  driver: "Driver",
};
export const roleLabel = (role: string) =>
  role
    .toLowerCase()
    .split("_")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
