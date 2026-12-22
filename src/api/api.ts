import {
  createApi,
  fetchBaseQuery,
  type BaseQueryApi,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import { session, type Session } from "./session";
import type {
  Account,
  Assignment,
  DigitalTrip,
  Driver,
  Failure,
  FleetRecord,
  FuelEntry,
  FuelReceipt,
  FuelStorage,
  FuelSummary,
  FuelVehicleAnalytics,
  Login,
  Page,
  Params,
  Payload,
  Resource,
  Success,
  Summary,
  Tokens,
  TripConflict,
  TripDashboardSummary,
  TripRoutePage,
  LiveTrip,
} from "./types";

const apiBaseUrl = new URL(
  import.meta.env.VITE_API_BASE_URL || "/api/v1",
  globalThis.location.origin,
).href;
const state = (api: BaseQueryApi) =>
  (api.getState() as { session: Session }).session;
const raw = fetchBaseQuery({
  baseUrl: apiBaseUrl.replace(/\/$/, ""),
  credentials: "include",
  timeout: 20000,
  prepareHeaders(headers, api) {
    headers.set("X-TMS-Client", "web");
    const token = (api.getState() as { session: Session }).session.accessToken;
    if (token) headers.set("Authorization", "Bearer " + token);
    return headers;
  },
});

const flights = new WeakMap<
  BaseQueryApi["dispatch"],
  Promise<Awaited<ReturnType<typeof raw>>>
>();
function refresh(context: BaseQueryApi) {
  const existing = flights.get(context.dispatch);
  if (existing) return existing;
  type RefreshResult = Awaited<ReturnType<typeof raw>>;
  const send = async (): Promise<RefreshResult> =>
    await raw(
      { url: "/auth/refresh", method: "POST" },
      { ...context, signal: new AbortController().signal },
      {},
    );
  const acquire = async (): Promise<RefreshResult> =>
    navigator.locks
      ? await navigator.locks.request<Promise<RefreshResult>>(
          "vt-holidays-refresh",
          send,
        )
      : send();
  const promise = acquire()
    .then((response) => {
      if (response.data) {
        context.dispatch(
          session.actions.token(
            (response.data as Success<Tokens>).data.accessToken,
          ),
        );
      } else if (response.error?.status === 401) {
        const expired = state(context).status === "ready";
        context.dispatch(session.actions.clear(expired));
        context.dispatch(api.util.resetApiState());
      }
      return response;
    })
    .finally(() => flights.delete(context.dispatch));
  flights.set(context.dispatch, promise);
  return promise;
}

const base: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, context, options) => {
  const token = state(context).accessToken;
  const initial = await raw(args, context, options);
  if (initial.error?.status !== 401) return initial;
  if (state(context).status !== "ready") return initial;
  if (state(context).accessToken === token) {
    const renewed = await refresh(context);
    if (renewed.error) return { error: renewed.error };
  }
  if (state(context).status !== "ready") return initial;
  return raw(args, context, options);
};

const data = <T>(response: Success<T>) => response.data;
export const api = createApi({
  baseQuery: base,
  reducerPath: "transportApi",
  tagTypes: ["Fleet", "Identity", "Fuel"],
  endpoints: (build) => ({
    fuelEntries: build.query<Page<FuelEntry>, Params>({
      query: (params) => ({ url: "/fuel-entries", params }),
      transformResponse: data<Page<FuelEntry>>,
      providesTags: ["Fuel"],
    }),
    fuelSummary: build.query<FuelSummary, Params>({
      query: (params) => ({ url: "/fuel-entries/summary", params }),
      transformResponse: data<FuelSummary>,
      providesTags: ["Fuel"],
    }),
    fuelVehicleAnalytics: build.query<FuelVehicleAnalytics[], Params>({
      query: (params) => ({
        url: "/fuel-entries/summary",
        params: { ...params, groupBy: "vehicle" },
      }),
      transformResponse: data<FuelVehicleAnalytics[]>,
      providesTags: ["Fuel"],
    }),
    fuelStorage: build.query<FuelStorage, void>({
      query: () => "/fuel-entries/storage/usage",
      transformResponse: data<FuelStorage>,
      providesTags: ["Fuel"],
    }),
    fuelReceipt: build.query<FuelReceipt, string>({
      query: (id) => "/fuel-entries/" + id + "/receipt",
      transformResponse: data<FuelReceipt>,
      keepUnusedDataFor: 0,
    }),
    tripConflicts: build.query<Page<TripConflict>, Params>({
      query: (params) => ({ url: "/trips/conflicts", params }),
      transformResponse: data<Page<TripConflict>>,
      providesTags: ["Fleet"],
    }),
    tripRoute: build.query<TripRoutePage, { id: string; cursor?: string }>({
      query: ({ id, cursor }) => ({
        url: "/trips/" + id + "/route",
        params: { cursor },
      }),
      transformResponse: data<TripRoutePage>,
      keepUnusedDataFor: 0,
    }),
    liveTrips: build.query<Page<LiveTrip>, { own: boolean; params: Params }>({
      query: ({ own, params }) => ({
        url: own ? "/trips/me/live" : "/trips/live",
        params,
      }),
      transformResponse: data<Page<LiveTrip>>,
      keepUnusedDataFor: 0,
    }),
    digitalTrips: build.query<
      Page<DigitalTrip>,
      { params: Params; own: boolean }
    >({
      query: ({ params, own }) => ({
        url: own ? "/trips/me" : "/trips",
        params,
      }),
      transformResponse: data<Page<DigitalTrip>>,
      providesTags: ["Fleet"],
    }),
    digitalTrip: build.query<DigitalTrip, string>({
      query: (id) => "/trips/" + id,
      transformResponse: data<DigitalTrip>,
      providesTags: ["Fleet"],
    }),
    digitalTripSummary: build.query<
      { totalTrips: number; totalKm: number },
      { params: Params; own: boolean }
    >({
      query: ({ params, own }) => ({
        url: own ? "/trips/me/summary" : "/trips/summary",
        params,
      }),
      transformResponse: data<{ totalTrips: number; totalKm: number }>,
      providesTags: ["Fleet"],
    }),
    tripDashboard: build.query<
      TripDashboardSummary,
      { params: Params; own: boolean }
    >({
      query: ({ params, own }) => ({
        url: own ? "/trips/me/dashboard" : "/trips/dashboard",
        params,
      }),
      transformResponse: data<TripDashboardSummary>,
      providesTags: ["Fleet"],
    }),
    restore: build.mutation<void, void>({
      async queryFn(_arg, context) {
        const renewal = await refresh(context);
        if (renewal.error) {
          if (renewal.error.status !== 401)
            context.dispatch(session.actions.unavailable());
          return { error: renewal.error };
        }
        const profile = await raw("/auth/me", context, {});
        if (profile.error) {
          context.dispatch(
            profile.error.status === 401
              ? session.actions.clear(false)
              : session.actions.unavailable(),
          );
          return { error: profile.error };
        }
        context.dispatch(
          session.actions.ready({
            user: (profile.data as Success<Account>).data,
            accessToken: state(context).accessToken ?? "",
          }),
        );
        return { data: undefined };
      },
    }),
    login: build.mutation<void, Login>({
      async queryFn(values, context) {
        const response = await raw(
          {
            url: "/auth/login",
            method: "POST",
            body: { ...values, transport: "web" },
          },
          context,
          {},
        );
        if (response.error) return { error: response.error };
        const { accessToken, user } = (
          response.data as Success<Tokens & { user: Account }>
        ).data;
        context.dispatch(session.actions.ready({ user, accessToken }));
        return { data: undefined };
      },
    }),
    me: build.query<Account, void>({
      query: () => "/auth/me",
      transformResponse: data<Account>,
      providesTags: ["Identity"],
    }),
    logout: build.mutation<void, void>({
      query: () => ({ url: "/auth/logout", method: "POST" }),
      transformResponse: () => undefined,
    }),
    changePassword: build.mutation<
      void,
      { currentPassword: string; newPassword: string }
    >({
      query: (body) => ({ url: "/auth/change-password", method: "POST", body }),
      transformResponse: () => undefined,
    }),
    list: build.query<
      Page<FleetRecord>,
      { resource: Resource; path?: string; params?: Params }
    >({
      query: ({ resource, path, params }) => ({
        url: path ?? "/" + resource,
        params,
      }),
      transformResponse: data<Page<FleetRecord>>,
      providesTags: ["Fleet"],
    }),
    eligibleDrivers: build.query<
      Page<Driver>,
      { vendorId: string; search?: string; cursor?: string }
    >({
      async queryFn(params, _context, _options, query) {
        const response = await query({
          url: "/drivers",
          params: { ...params, isActive: true, limit: 15 },
        });
        if (response.error) return { error: response.error };
        const page = (response.data as Success<Page<Driver>>).data;
        const availability = await Promise.all(
          page.items.map((driver) =>
            query({
              url: "/vehicle-assignments",
              params: {
                driverId: driver.id,
                vendorId: params.vendorId,
                isActive: true,
                limit: 1,
              },
            }),
          ),
        );
        const failure = availability.find((result) => result.error);
        if (failure?.error) return { error: failure.error };
        return {
          data: {
            nextCursor: page.nextCursor,
            items: page.items.filter(
              (_driver, i) =>
                (availability[i]?.data as Success<Page<Assignment>> | undefined)
                  ?.data.items.length === 0,
            ),
          },
        };
      },
      providesTags: ["Fleet"],
    }),
    record: build.query<
      FleetRecord | null,
      { resource: Resource; path: string }
    >({
      query: ({ path }) => path,
      transformResponse: data<FleetRecord | null>,
      providesTags: ["Fleet"],
    }),
    summary: build.query<Summary, string>({
      query: (path) => path,
      transformResponse: data<Summary>,
      providesTags: ["Fleet"],
    }),
    save: build.mutation<
      FleetRecord | null,
      { path: string; method: "POST" | "PATCH" | "DELETE"; body?: Payload }
    >({
      query: (args) => ({
        url: args.path,
        method: args.method,
        body: args.body,
      }),
      transformResponse: data<FleetRecord | null>,
      invalidatesTags: (_result, error) =>
        !error || error.status === 409 ? ["Fleet", "Identity"] : [],
    }),
  }),
});

export function failure(error: unknown): Partial<Failure> {
  if (typeof error !== "object" || !error || !("data" in error)) return {};
  return typeof error.data === "object" && error.data
    ? (error.data as Partial<Failure>)
    : {};
}
export function errorMessage(error: unknown) {
  const response = failure(error);
  if (response.message) return response.message;
  if (typeof error === "object" && error && "status" in error) {
    if (error.status === 403) return "You don’t have access to this resource.";
    if (error.status === 404) return "This record could not be found.";
    if (error.status === "FETCH_ERROR" || error.status === "TIMEOUT_ERROR")
      return "Could not reach the transport API. Check your connection and retry.";
  }
  return "Could not complete this request. Please try again.";
}
