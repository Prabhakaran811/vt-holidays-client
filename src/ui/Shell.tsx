import { createContext, useContext, useState, type ReactNode } from "react";
import {
  Box,
  Button,
  Drawer,
  IconButton,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ArrowLeftToLine,
  Building2,
  CarFront,
  ChevronDown,
  ChevronRight,
  CircleUserRound,
  ClipboardCheck,
  Fuel,
  Gauge,
  Handshake,
  IdCard,
  Menu as MenuIcon,
  Network,
  Route,
  Settings,
  UsersRound,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  isAdmin,
  workspaceName,
  workspaces,
  type Workspace,
} from "../api/session";
import { useAppSelector } from "../api/store";
import type { Account } from "../api/types";
import { SignOutButton, Unauthorized } from "../features/access/AuthPages";
import { Brand, ProfileAvatar } from "./common";

const menu = [
  { path: "/", name: "Dashboard", icon: Gauge },
  { path: "/managers", name: "Managers", icon: Network },
  { path: "/vendors", name: "Vendors", icon: Handshake },
  { path: "/customers", name: "Company Master", icon: Building2 },
  { path: "/trips", name: "Trip Management", icon: Route },
  { path: "/fuel", name: "Fuel Management", icon: Fuel },
  { path: "/drivers", name: "Drivers", icon: IdCard },
  { path: "/vehicles", name: "Vehicles", icon: CarFront },
  {
    path: "/vehicle-assignments",
    name: "Vehicle Assignments",
    icon: ClipboardCheck,
  },
  { path: "/users", name: "User Management", icon: UsersRound },
  { path: "/profile", name: "My Profile", icon: CircleUserRound },
  { path: "/settings", name: "Settings", icon: Settings },
] as const;
export function navigation(account: Account, workspace: Workspace | undefined) {
  return menu.filter(({ path }) => {
    if (path === "/" || path === "/profile" || path === "/settings")
      return true;
    if (workspace === "driver") return path === "/drivers" || path === "/trips";
    if (!workspace) return false;
    if (path === "/users" || path === "/customers")
      return workspace === "management" && isAdmin(account);
    if (path === "/managers") return workspace === "management";
    return true;
  });
}
type AppSession = {
  account: Account;
  workspace?: Workspace;
  compact: boolean;
  toggleCompact: () => void;
};
const WorkspaceContext = createContext<AppSession | null>(null);
export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("Workspace context is missing");
  return value;
}
export function PermissionGuard({
  resource,
  children,
}: {
  resource: string;
  children: ReactNode;
}) {
  const { account, workspace } = useWorkspace();
  return navigation(account, workspace).some(
    ({ path }) => path === "/" + resource,
  ) ? (
    children
  ) : (
    <Unauthorized />
  );
}

function AppSidebar({
  items,
  compact,
  onNavigate,
}: {
  items: ReturnType<typeof navigation>;
  compact: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav
      className={"sidebar " + (compact ? "sidebar-compact" : "")}
      aria-label="Main navigation"
    >
      <Brand small />
      <div className="sidebar-section">{!compact && "WORKSPACE"}</div>
      <div className="sidebar-links">
        {items
          .filter(({ path }) => path !== "/profile" && path !== "/settings")
          .map(({ path, name, icon: Icon }) => (
            <Tooltip key={path} placement="right" title={compact ? name : ""}>
              <NavLink
                to={path}
                end={path === "/"}
                onClick={onNavigate}
                aria-label={name}
              >
                <Icon size={19} />
                <span>{name}</span>
              </NavLink>
            </Tooltip>
          ))}
      </div>
      <div className="sidebar-bottom">
        {items
          .filter(({ path }) => path === "/profile" || path === "/settings")
          .map(({ path, name, icon: Icon }) => (
            <Tooltip key={path} placement="right" title={compact ? name : ""}>
              <NavLink to={path} onClick={onNavigate} aria-label={name}>
                <Icon size={19} />
                <span>{name}</span>
              </NavLink>
            </Tooltip>
          ))}
        {!compact && <SignOutButton />}
      </div>
    </nav>
  );
}

function AppHeader({
  account,
  workspace,
  available,
  select,
  onToggle,
  compact,
}: {
  account: Account;
  workspace?: Workspace;
  available: Workspace[];
  select: (value: Workspace) => void;
  onToggle: () => void;
  compact: boolean;
}) {
  const location = useLocation();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [workspaceAnchor, setWorkspaceAnchor] = useState<HTMLElement | null>(
    null,
  );
  const current = menu.find(
    (item) => item.path === "/" + location.pathname.split("/")[1],
  );
  return (
    <header className="app-header">
      <IconButton aria-label="Toggle navigation" onClick={onToggle}>
        <span className="desktop-toggle">
          {compact ? <MenuIcon size={20} /> : <ArrowLeftToLine size={19} />}
        </span>
        <span className="mobile-toggle">
          <MenuIcon size={20} />
        </span>
      </IconButton>
      <div className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Workspace</Link>
        <ChevronRight size={13} />
        <span>{current?.name ?? "Dashboard"}</span>
        {location.pathname.split("/").length > 2 && (
          <>
            <ChevronRight size={13} />
            <span>Details</span>
          </>
        )}
      </div>
      <div className="header-actions">
        {available.length > 1 && (
          <Button
            size="small"
            variant="outlined"
            className="workspace-select"
            endIcon={<ChevronDown size={14} />}
            onClick={(e) => setWorkspaceAnchor(e.currentTarget)}
          >
            {workspace ? workspaceName[workspace] : "Workspace"}
          </Button>
        )}
        <Menu
          anchorEl={workspaceAnchor}
          open={!!workspaceAnchor}
          onClose={() => setWorkspaceAnchor(null)}
        >
          {available.map((item) => (
            <MenuItem
              selected={item === workspace}
              key={item}
              onClick={() => {
                select(item);
                setWorkspaceAnchor(null);
              }}
            >
              {workspaceName[item]} workspace
            </MenuItem>
          ))}
        </Menu>
        <Button
          className="header-user"
          aria-label="Open profile menu"
          onClick={(e) => setAnchor(e.currentTarget)}
          color="inherit"
        >
          <ProfileAvatar name={account.fullName} />
          <span className="header-user-text">
            <strong>{account.fullName}</strong>
            <small>{workspace ? workspaceName[workspace] : "Account"}</small>
          </span>
          <ChevronDown size={15} />
        </Button>
        <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
          <MenuItem
            component={Link}
            to="/profile"
            onClick={() => setAnchor(null)}
          >
            My profile
          </MenuItem>
          <MenuItem
            component={Link}
            to="/settings"
            onClick={() => setAnchor(null)}
          >
            Settings
          </MenuItem>
          <Box sx={{ px: 1 }}>
            <SignOutButton />
          </Box>
        </Menu>
      </div>
    </header>
  );
}

export function AppShell() {
  const user = useAppSelector((s) => s.session.user);
  const [selection, select] = useState<Workspace>();
  const [mobile, setMobile] = useState(false);
  const [compact, setCompact] = useState(
    () => localStorage.getItem("vt-compact-nav") === "true",
  );
  if (!user) return null;
  const available = workspaces(user);
  const workspace =
    selection && available.includes(selection) ? selection : available[0];
  const toggleCompact = () => {
    localStorage.setItem("vt-compact-nav", String(!compact));
    setCompact(!compact);
  };
  const items = navigation(user, workspace);
  return (
    <WorkspaceContext.Provider
      value={{ account: user, workspace, compact, toggleCompact }}
    >
      <div className={"application " + (compact ? "shell-compact" : "")}>
        <aside className="desktop-sidebar">
          <AppSidebar items={items} compact={compact} />
        </aside>
        <Drawer
          open={mobile}
          onClose={() => setMobile(false)}
          slotProps={{ paper: { sx: { width: 246, border: 0 } } }}
        >
          <AppSidebar
            items={items}
            compact={false}
            onNavigate={() => setMobile(false)}
          />
        </Drawer>
        <div className="workspace">
          <AppHeader
            account={user}
            workspace={workspace}
            available={available}
            select={select}
            compact={compact}
            onToggle={() =>
              window.matchMedia("(max-width: 900px)").matches
                ? setMobile(!mobile)
                : toggleCompact()
            }
          />
          <main className="workspace-content" id="main-workspace">
            <Typography
              component="a"
              href="#main-workspace"
              className="skip-link"
            >
              Skip to workspace
            </Typography>
            <Outlet />
          </main>
        </div>
      </div>
    </WorkspaceContext.Provider>
  );
}
