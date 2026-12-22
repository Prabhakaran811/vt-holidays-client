import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@mui/material";
import { App } from "../src/App";
import { api, errorMessage } from "../src/api/api";
import { session, type Workspace, workspaces } from "../src/api/session";
import { createStore } from "../src/api/store";
import type { Account } from "../src/api/types";
import { ConfirmDialog } from "../src/ui/common";
import { navigation } from "../src/ui/Shell";
import { theme } from "../src/ui/theme";
import { downloadTripsExcel } from "../src/features/trips/trip-export";

vi.mock("../src/features/trips/trip-export", () => ({
  downloadTripsExcel: vi.fn(async () => undefined),
}));

configure({ asyncUtilTimeout: 5000 });

const administrator: Account = {
  id: "507f1f77bcf86cd799439011",
  userCode: "ADMIN",
  fullName: "Test Admin",
  username: "testadmin",
  phoneNumber: "9000000000",
  role: "SUPER_ADMIN",
  roles: ["SUPER_ADMIN"],
  isActive: true,
  mustChangePassword: false,
  profiles: { managerId: null, vendorId: null, driverId: null },
};
const multi: Account = {
  ...administrator,
  role: "VENDOR",
  roles: ["VENDOR", "DRIVER"],
  profiles: {
    managerId: null,
    vendorId: "507f1f77bcf86cd799439012",
    driverId: "507f1f77bcf86cd799439013",
  },
};
const ok = (data: unknown) =>
  new Response(
    JSON.stringify({ success: true, message: "Operation successful", data }),
    { headers: { "Content-Type": "application/json" } },
  );
const unauthorized = () =>
  new Response(
    JSON.stringify({
      success: false,
      message: "Invalid or expired token",
      errorCode: "INVALID_TOKEN",
    }),
    { status: 401, headers: { "Content-Type": "application/json" } },
  );
const path = (request: Request) =>
  new URL(request.url, "http://localhost").pathname;
const emptyPage = { items: [], nextCursor: null };
const emptyDashboard = {
  totalTrips: 0,
  totalKm: 0,
  totalCompanies: 0,
  companies: emptyPage,
};
let fetchMock: ReturnType<
  typeof vi.fn<(request: Request) => Promise<Response>>
>;
beforeEach(() => {
  fetchMock = vi.fn<(request: Request) => Promise<Response>>(async (request) =>
    path(request).endsWith("/auth/refresh")
      ? unauthorized()
      : ok(path(request).endsWith("/dashboard") ? emptyDashboard : emptyPage),
  );
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function app(route = "/", account?: Account) {
  const store = createStore();
  if (account)
    store.dispatch(
      session.actions.ready({
        user: account,
        accessToken: "test-access-token",
      }),
    );
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[route]}>
          <App />
        </MemoryRouter>
      </ThemeProvider>
    </Provider>,
  );
  return store;
}

describe("access and workspace navigation", () => {
  it("protects management routes and validates empty login without calling login", async () => {
    app("/vehicles");
    fireEvent.click(await screen.findByRole("button", { name: "Sign In" }));
    expect(await screen.findByText("Enter your password.")).toBeTruthy();
    expect(
      fetchMock.mock.calls.some(([request]) =>
        path(request).endsWith("/auth/login"),
      ),
    ).toBe(false);
  });
  it("uses browser login and routes temporary credentials to change password", async () => {
    fetchMock.mockImplementation(async (request) => {
      if (path(request).endsWith("/auth/login")) {
        expect(request.headers.get("X-TMS-Client")).toBe("web");
        expect(request.credentials).toBe("include");
        expect(await request.json()).toEqual({
          username: "testadmin",
          password: "test-password",
          transport: "web",
        });
        return ok({
          accessToken: "test-token",
          user: { ...administrator, mustChangePassword: true },
        });
      }
      return unauthorized();
    });
    app("/login");
    fireEvent.change(await screen.findByLabelText("Username"), {
      target: { value: "testadmin" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "test-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(
      await screen.findByRole("heading", { name: "Change password" }),
    ).toBeTruthy();
  });
  it("returns to the dashboard when signing in from an expired password-change page", async () => {
    fetchMock.mockImplementation(async (request) => {
      if (path(request).endsWith("/auth/refresh")) return unauthorized();
      if (path(request).endsWith("/auth/login"))
        return ok({ accessToken: "new-token", user: administrator });
      return ok(
        path(request).endsWith("/dashboard") ? emptyDashboard : emptyPage,
      );
    });
    app("/change-password");
    fireEvent.change(await screen.findByLabelText("Username"), {
      target: { value: "testadmin" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "updated-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(
      await screen.findByRole(
        "heading",
        { name: /^Dashboard$/ },
        { timeout: 12000 },
      ),
    ).toBeTruthy();
  }, 15000);

  it("lets an authenticated user leave the optional password-change form", async () => {
    app("/change-password", administrator);
    fireEvent.click(
      await screen.findByRole("link", { name: "Back to dashboard" }),
    );
    expect(
      await screen.findByRole("heading", { name: /^Dashboard$/ }),
    ).toBeTruthy();
  });

  it("shows lifetime vehicle totals and paginates company-wise trip summaries", async () => {
    const vehicleId = "507f1f77bcf86cd799439020";
    const vehicle = {
      id: vehicleId,
      registrationNumber: "TN01AB1234",
      vehicleCode: "VEH-TEST",
      manufacturer: "Example",
      model: "Cab",
      isActive: true,
      status: "AVAILABLE",
    };
    const first = {
      customerId: "507f1f77bcf86cd799439021",
      customerName: "Example Company",
      totalTrips: 8,
      totalKm: 160,
    };
    const second = {
      customerId: "507f1f77bcf86cd799439022",
      customerName: "Other Company",
      totalTrips: 4,
      totalKm: 92.5,
    };
    fetchMock.mockImplementation(async (request) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith(`/vehicles/${vehicleId}`)) return ok(vehicle);
      if (url.pathname.endsWith(`/vehicles/${vehicleId}/driver`))
        return ok(null);
      if (url.pathname.endsWith("/trips/dashboard")) {
        expect(url.searchParams.get("vehicleId")).toBe(vehicleId);
        expect(url.searchParams.has("from")).toBe(false);
        expect(url.searchParams.has("to")).toBe(false);
        return ok({
          totalTrips: 12,
          totalKm: 252.5,
          totalCompanies: 2,
          companies: url.searchParams.has("cursor")
            ? { items: [second], nextCursor: null }
            : { items: [first], nextCursor: "next-company" },
        });
      }
      return ok(emptyPage);
    });
    app(`/vehicles/${vehicleId}`, administrator);
    expect(
      await screen.findByRole("heading", { name: "Vehicle trip summary" }),
    ).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "12" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "252.5 km" })).toBeTruthy();
    const firstLink = await screen.findByRole("link", {
      name: first.customerName,
    });
    expect(firstLink.getAttribute("href")).toBe(
      `/trips?vehicleId=${vehicleId}&customerId=${first.customerId}`,
    );
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(
      await screen.findByRole("link", { name: second.customerName }),
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: "12" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "252.5 km" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(
      await screen.findByRole("link", { name: first.customerName }),
    ).toBeTruthy();
  });

  it("shows monthly dashboard gauges and opens filtered trip and company tables", async () => {
    const company = {
      customerId: "company-1",
      customerName: "Test Company",
      totalTrips: 2,
      totalKm: 26,
    };
    const trip = {
      id: "trip-1",
      tripId: "TRP-DASHBOARD",
      customerId: company.customerId,
      customerNameSnapshot: company.customerName,
      driverNameSnapshot: "Test Driver",
      vehicleNumberSnapshot: "TN01AB1234",
      startTime: "2025-01-01T12:00:00Z",
      status: "COMPLETED",
      startKm: 100,
      endKm: 126,
      totalKm: 26,
    };
    fetchMock.mockImplementation(async (request) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith("/trips/dashboard")) {
        const filtered =
          url.searchParams.get("from") === "2025-01-01" &&
          url.searchParams.get("to") === "2025-01-31";
        return ok(
          filtered
            ? {
                totalTrips: 2,
                totalKm: 26,
                totalCompanies: 1,
                companies: { items: [company], nextCursor: null },
              }
            : emptyDashboard,
        );
      }
      if (url.pathname.endsWith("/trips"))
        return ok({ items: [trip], nextCursor: null });
      return ok(emptyPage);
    });
    app("/", administrator);
    expect(
      await screen.findByRole("button", { name: /Total trips: 0/ }),
    ).toBeTruthy();
    const today = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Kolkata",
    }).format(new Date());
    expect((screen.getByLabelText("From") as HTMLInputElement).value).toBe(
      today.slice(0, 7) + "-01",
    );
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2025-01-01" },
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2025-01-31" },
    });
    fireEvent.click(
      await screen.findByRole("button", { name: /Total companies: 1/ }),
    );
    expect(
      await screen.findByRole("table", { name: "Company details" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: company.customerName }));
    expect(await screen.findByText(trip.tripId)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Total KM: 26 km/ }));
    expect(
      await screen.findByRole("table", { name: "Kilometre details" }),
    ).toBeTruthy();
    expect(
      fetchMock.mock.calls.some(
        ([request]) =>
          new URL(request.url).searchParams.get("customerId") ===
          company.customerId,
      ),
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Current month" }));
    expect(
      await screen.findByRole("button", { name: /Total trips: 0/ }),
    ).toBeTruthy();
  }, 15000);

  it("restores through the refresh cookie and fetches the current identity", async () => {
    fetchMock.mockImplementation(async (request) => {
      if (path(request).endsWith("/auth/refresh"))
        return ok({ accessToken: "restored" });
      if (path(request).endsWith("/auth/me")) {
        expect(request.headers.get("Authorization")).toBe("Bearer restored");
        return ok(administrator);
      }
      return ok({ items: [], nextCursor: null });
    });
    app("/settings");
    expect(
      await screen.findByRole("heading", { name: "Settings" }),
    ).toBeTruthy();
  });
  it("keeps distinct navigation for vendor and driver workspaces", () => {
    expect(workspaces(multi)).toEqual(["vendor", "driver"]);
    const paths = (workspace: Workspace) =>
      navigation(multi, workspace).map((item) => item.path);
    expect(paths("vendor")).toContain("/vehicles");
    expect(paths("driver")).not.toContain("/vehicles");
    expect(paths("vendor")).not.toContain("/users");
  });
  it("switches a multi-role user to the driver workspace", async () => {
    app("/settings", multi);
    fireEvent.click(screen.getByRole("button", { name: "Vendor" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Driver workspace" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Vehicles" })).toBeNull(),
    );
    expect(screen.getByRole("link", { name: "Drivers" })).toBeTruthy();
  });
  it("renders access denied for vendor attempts to reach user management", async () => {
    app("/users", multi);
    expect(
      await screen.findByRole("heading", { name: "Access unavailable" }),
    ).toBeTruthy();
  });
});

describe("fleet pages and API", () => {
  it("shows fuel details on Overview and requests a receipt only when its icon is opened", async () => {
    const receiptPath = "/fuel-entries/507f1f77bcf86cd799439014/receipt";
    fetchMock.mockImplementation(async (request) => {
      const url = path(request);
      if (url.endsWith(receiptPath))
        return ok({
          url: "https://storage.example.test/receipt.jpg",
          expiresIn: 300,
          originalFileName: "receipt.jpg",
          mimeType: "image/jpeg",
        });
      if (url.endsWith("/fuel-entries/summary"))
        return ok({ count: 1, totalPaise: 47500, quantityMl: 5000 });
      if (url.endsWith("/fuel-entries/storage/usage"))
        return ok({
          files: 1,
          bytes: 100,
          averageBytes: 100,
          fuelReceiptBytes: 100,
          remainingBytes: 999999900,
          percent: 0.00001,
          warning: null,
        });
      if (url.endsWith("/fuel-entries"))
        return ok({
          nextCursor: null,
          items: [
            {
              id: "507f1f77bcf86cd799439014",
              fuelEntryId: "FUEL-TEST",
              fueledAt: "2026-12-09T10:00:00Z",
              driverName: "Test Driver",
              vehicleNumber: "TN01AB1234",
              vendorName: "Test Vendor",
              odometer: 100,
              quantityMl: 5000,
              pricePaise: 9500,
              totalPaise: 47500,
              fuelType: "DIESEL",
              fullTank: false,
              stationName: "Test Fuel Station",
              stationAddress: "Chennai",
              receiptNumber: "R-123",
              remarks: "Trip refuel",
              paymentMethod: "Cash",
              paidBy: "Driver",
              receiptStatus: "ATTACHED",
            },
          ],
        });
      return ok({ items: [], nextCursor: null });
    });
    app("/fuel", administrator);
    expect(
      await screen.findByRole("table", { name: "Fuel entries" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("tab", { name: "Overview", selected: true }),
    ).toBeTruthy();
    expect(screen.getByText("Test Fuel Station")).toBeTruthy();
    expect(screen.getByText("Partial fill")).toBeTruthy();
    expect(screen.getByText("R-123")).toBeTruthy();
    expect(screen.getByText("Trip refuel")).toBeTruthy();
    expect(screen.getByText(/9 Dec 2026/)).toHaveProperty(
      "dateTime",
      "2026-12-09T10:00:00Z",
    );
    expect(screen.queryByRole("tab", { name: "Pending approvals" })).toBeNull();
    const preview = screen.getByRole("button", {
      name: "View receipt photo for FUEL-TEST",
    });
    expect(
      fetchMock.mock.calls.some(([req]) => path(req).endsWith(receiptPath)),
    ).toBe(false);
    fireEvent.click(preview);
    const image = await screen.findByRole("img", { name: "Fuel receipt" });
    expect(image.getAttribute("src")).toBe(
      "https://storage.example.test/receipt.jpg",
    );
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(image.getAttribute("style")).toContain("125%");
    fireEvent.click(
      screen.getByRole("button", { name: "Close receipt preview" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("opens the administrator customer editor", async () => {
    app("/customers", administrator);
    expect(
      await screen.findByRole("heading", { name: "Company Master" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "New customer" }));
    expect(await screen.findByLabelText("Company name")).toBeTruthy();
    expect(screen.getByLabelText(/Site location \/ address/)).toBeTruthy();
    expect(screen.getByLabelText(/Contact person number/)).toBeTruthy();
    expect(
      screen.getByRole("combobox", { name: "Add an authorized vendor" }),
    ).toBeTruthy();
  });

  it("uses own-trip endpoints in the driver workspace", async () => {
    const onlyDriver: Account = {
      ...administrator,
      role: "DRIVER",
      roles: ["DRIVER"],
      profiles: {
        managerId: null,
        vendorId: null,
        driverId: "507f1f77bcf86cd799439013",
      },
    };
    app("/trips", onlyDriver);
    expect(
      await screen.findByRole("heading", { name: "Trip Management" }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([req]) => path(req).endsWith("/trips/me")),
      ).toBe(true),
    );
    expect(
      fetchMock.mock.calls.some(([req]) =>
        path(req).endsWith("/trips/conflicts"),
      ),
    ).toBe(false);
  });
  it("allows clearing dates and trip status together", async () => {
    app("/trips?from=2026-12-21&to=2026-12-21", administrator);
    fireEvent.click(
      await screen.findByRole("tab", { name: "Cancelled trips" }),
    );
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([request]) => {
          const url = new URL(request.url);
          return (
            url.pathname.endsWith("/trips") &&
            url.searchParams.get("status") === "CANCELLED"
          );
        }),
      ).toBe(true),
    );
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(
      screen.getByRole("tab", { name: "All trips", selected: true }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([request]) => {
          const url = new URL(request.url);
          return (
            url.pathname.endsWith("/trips") &&
            !url.searchParams.has("from") &&
            !url.searchParams.has("to") &&
            !url.searchParams.has("status")
          );
        }),
      ).toBe(true),
    );
  });
  it("exports every filtered trip page and displays odometer and GPS distances", async () => {
    const first = {
      id: "trip1",
      tripId: "TRP-FIRST",
      driverNameSnapshot: "Test Driver",
      vehicleNumberSnapshot: "TN01AB1234",
      customerNameSnapshot: "Test customer",
      startTime: "2026-12-21T12:00:00Z",
      status: "COMPLETED",
      startKm: 100,
      endKm: 113,
      totalKm: 13,
      gpsDistanceKm: 9.4,
    };
    const second = { ...first, id: "trip2", tripId: "TRP-SECOND" };
    fetchMock.mockImplementation(async (request) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith("/trips")) {
        expect(url.searchParams.get("from")).toBe("2026-12-21");
        return url.searchParams.has("cursor")
          ? ok({ items: [second], nextCursor: null })
          : ok({ items: [first], nextCursor: "next-cursor" });
      }
      if (url.pathname.endsWith("/trips/summary"))
        return ok({ totalTrips: 2, totalKm: 26 });
      return ok({ items: [], nextCursor: null });
    });
    app("/trips?from=2026-12-21", administrator);
    expect(await screen.findByText("TRP-FIRST")).toBeTruthy();
    expect(screen.getByText("100")).toBeTruthy();
    expect(screen.getByText("113")).toBeTruthy();
    expect(screen.getByText("9.4 km")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Download Excel" }));
    await waitFor(() =>
      expect(downloadTripsExcel).toHaveBeenCalledWith([first, second]),
    );
    const exportRequests = fetchMock.mock.calls
      .map(([request]) => new URL(request.url))
      .filter(
        (url) =>
          url.pathname.endsWith("/trips") &&
          url.searchParams.get("limit") === "100",
      );
    expect(exportRequests.map((url) => url.searchParams.get("cursor"))).toEqual(
      [null, "next-cursor"],
    );
  });
  it.each([
    ["managers", "Managers", "New manager"],
    ["vendors", "Vendors", "New vendor"],
    ["drivers", "Drivers", "New driver"],
    ["vehicles", "Vehicles", "New vehicle"],
    ["vehicle-assignments", "Vehicle Assignments", "Assign vehicle"],
    ["users", "User Management", "New user"],
  ])(
    "loads and opens the %s management form",
    async (resource, title, button) => {
      app("/" + resource, administrator);
      expect(await screen.findByRole("heading", { name: title })).toBeTruthy();
      await waitFor(() =>
        expect(
          fetchMock.mock.calls.some(([request]) =>
            path(request).endsWith("/" + resource),
          ),
        ).toBe(true),
      );
      fireEvent.click(screen.getByRole("button", { name: button }));
      expect(await screen.findByRole("dialog")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    },
  );
  it("posts an assignment and surfaces the backend conflict message", async () => {
    fetchMock.mockImplementation(async (request) => {
      expect(path(request)).toBe("/api/v1/vehicle-assignments");
      expect(await request.json()).toEqual({
        driverId: "driver",
        vehicleId: "vehicle",
      });
      return new Response(
        JSON.stringify({
          success: false,
          errorCode: "VEHICLE_ALREADY_ASSIGNED",
          message: "Vehicle already has an active assignment",
        }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      );
    });
    const store = createStore();
    store.dispatch(
      session.actions.ready({ user: administrator, accessToken: "token" }),
    );
    const action = await store.dispatch(
      api.endpoints.save.initiate({
        path: "/vehicle-assignments",
        method: "POST",
        body: { driverId: "driver", vehicleId: "vehicle" },
      }),
    );
    expect("error" in action && errorMessage(action.error)).toBe(
      "Vehicle already has an active assignment",
    );
  });
  it("refreshes one time when protected queries fail concurrently", async () => {
    let refreshes = 0;
    fetchMock.mockImplementation(async (request) => {
      if (path(request).endsWith("/auth/refresh")) {
        refreshes++;
        await new Promise((resolve) => setTimeout(resolve, 25));
        return ok({ accessToken: "renewed" });
      }
      if (request.headers.get("Authorization") !== "Bearer renewed")
        return unauthorized();
      return ok({ items: [], nextCursor: null });
    });
    const store = createStore();
    store.dispatch(
      session.actions.ready({ user: administrator, accessToken: "expired" }),
    );
    await Promise.all([
      store
        .dispatch(api.endpoints.list.initiate({ resource: "drivers" }))
        .unwrap(),
      store
        .dispatch(api.endpoints.list.initiate({ resource: "vehicles" }))
        .unwrap(),
    ]);
    expect(refreshes).toBe(1);
  });
  it("confirms a destructive action without browser dialogs", async () => {
    const onConfirm = vi.fn();
    render(
      <ThemeProvider theme={theme}>
        <ConfirmDialog
          title="Delete record"
          confirm="Delete"
          onClose={() => undefined}
          onConfirm={onConfirm}
          busy={false}
          danger
        >
          Confirm deletion.
        </ConfirmDialog>
      </ThemeProvider>,
    );
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Delete" })),
    );
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
