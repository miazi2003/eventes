import { NextRequest, NextResponse } from "next/server";
export const runtime = "nodejs";
async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const trace =
    process.env.AUTH_ORIGIN_DEBUG === "true" &&
    process.env.NODE_ENV !== "production";
  if (trace && path.startsWith("/api/auth/"))
    console.info(
      "[auth-origin-proxy]",
      JSON.stringify({
        path,
        method: req.method,
        origin: req.headers.get("origin"),
        expectedOrigin: req.nextUrl.origin,
      }),
    );
  // Tokens stay between the servers, never in a browser response.
  const authPaths = [
    "/api/auth/sign-in/email",
    "/api/auth/sign-up/email",
    "/api/auth/sign-in/social",
    "/api/auth/sign-out",
    "/api/auth/link-social",
  ];
  if (
    !authPaths.includes(path) &&
    !path.startsWith("/api/private/") &&
    !path.startsWith("/api/events")
  )
    return new Response(null, { status: 404 });
  if (req.method !== "GET" && req.headers.get("origin") !== req.nextUrl.origin)
    return new Response(null, { status: 403 });
  const headers = new Headers({
    cookie: req.headers.get("cookie") || "",
    "content-type": "application/json",
  });
  const origin = req.headers.get("origin");
  if (origin) headers.set("origin", origin);
  const base = process.env.API_URL!;
  if (!base) {
    return NextResponse.json(
      {
        message:
          "API_URL is missing. Restart the Next.js server after configuring .env.local.",
      },
      { status: 503 },
    );
  }
  try {
    if (path.startsWith("/api/private/")) {
      const result = await fetch(base + "/api/auth/token", {
        headers,
        cache: "no-store",
      });
      if (!result.ok) {
        const status = result.status === 401 ? 401 : 503;
        return NextResponse.json(
          {
            message:
              status === 401
                ? "Please sign in"
                : "Authentication service unavailable",
          },
          { status },
        );
      }
      const { token } = await result.json();
      headers.set("authorization", `Bearer ${token}`);
    }
    const upstream = await fetch(base + path + req.nextUrl.search, {
      method: req.method,
      headers,
      body: req.method === "GET" ? undefined : await req.text(),
      redirect: "manual",
      cache: "no-store",
    });
    if (trace && path.startsWith("/api/auth/"))
      console.info(
        "[auth-origin-upstream]",
        JSON.stringify({
          path,
          method: req.method,
          origin: headers.get("origin"),
          status: upstream.status,
        }),
      );
    // Email sign-in responses contain a session token. Do not forward that JSON token.
    const isEmail = [
      "/api/auth/sign-in/email",
      "/api/auth/sign-up/email",
    ].includes(path);
    const body =
      isEmail && upstream.ok
        ? JSON.stringify({ success: true })
        : upstream.body;
    const response = new NextResponse(body, { status: upstream.status });
    response.headers.set(
      "content-type",
      upstream.headers.get("content-type") || "application/json",
    );
    response.headers.set("cache-control", "no-store");
    for (const cookie of upstream.headers.getSetCookie())
      response.headers.append("set-cookie", cookie);
    const location = upstream.headers.get("location");
    if (location) response.headers.set("location", location);
    return response;
  } catch {
    return NextResponse.json(
      { message: "Server unavailable. Please try again." },
      { status: 503 },
    );
  }
}
export {
  proxy as GET,
  proxy as POST,
  proxy as PUT,
  proxy as PATCH,
  proxy as DELETE,
};
