export default {
  async fetch(request, env) {
    const url = new globalThis.URL(request.url);
    if (!url.pathname.startsWith("/api/v1/")) {
      return env.ASSETS.fetch(request);
    }

    const upstream = new globalThis.URL(env.API_ORIGIN);
    upstream.pathname = url.pathname;
    upstream.search = url.search;
    const headers = new globalThis.Headers(request.headers);
    headers.delete("Host");

    try {
      return await globalThis.fetch(upstream, {
        method: request.method,
        headers,
        body: request.body,
        redirect: "manual",
        cache: "no-store",
      });
    } catch {
      return globalThis.Response.json(
        {
          success: false,
          message: "The API is temporarily unavailable.",
          errorCode: "UPSTREAM_UNAVAILABLE",
        },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }
  },
};
