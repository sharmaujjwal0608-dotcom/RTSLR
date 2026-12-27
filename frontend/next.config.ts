import type { NextConfig } from "next";

/**
 * Security headers follow docs/SECURITY_PRIVACY.md (Agent 12).
 * The CSP is fixed at build time: NEXT_PUBLIC_API_BASE_URL and, only when the
 * landmark models are hosted elsewhere, NEXT_PUBLIC_HAND_MODEL_URL and
 * NEXT_PUBLIC_FACE_MODEL_URL must be set when `next build` runs.
 */

const isDev = process.env.NODE_ENV === "development";

/** Origin of an absolute http(s) URL, or null for relative/invalid values. */
function originOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    return /^https?:$/.test(u.protocol) ? u.origin : null;
  } catch {
    return null;
  }
}

/** Origin plus directory of an absolute http(s) URL (CSP path prefix), or null. */
function dirSourceOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    if (!/^https?:$/.test(u.protocol)) return null;
    return u.origin + u.pathname.slice(0, u.pathname.lastIndexOf("/") + 1);
  } catch {
    return null;
  }
}

const apiOrigin = originOf(
  process.env.NEXT_PUBLIC_API_BASE_URL ?? (isDev ? "http://localhost:8000" : ""),
);
// By default the models come from this site. A same-origin path yields null and adds nothing.
const modelSources = [process.env.NEXT_PUBLIC_HAND_MODEL_URL, process.env.NEXT_PUBLIC_FACE_MODEL_URL].map(dirSourceOf);

const connectSrc = [
  "'self'",
  "blob:",
  "data:",
  apiOrigin,
  ...modelSources,
  // Development only: HMR websocket and a local API on any port.
  ...(isDev
    ? ["ws://localhost:*", "ws://127.0.0.1:*", "http://localhost:*", "http://127.0.0.1:*"]
    : []),
].filter((v): v is string => Boolean(v));

const contentSecurityPolicy = [
  "default-src 'self'",
  // 'unsafe-eval' is development only (React dev tooling).
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "media-src 'self' blob:",
  `connect-src ${[...new Set(connectSrc)].join(" ")}`,
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "frame-src 'none'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  // Production only: would rewrite http://localhost API calls in development.
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const speechWorkerPolicy = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'",
  "connect-src 'self' data:",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  {
    key: "Permissions-Policy",
    value:
      "camera=(self), microphone=(self), geolocation=(), display-capture=(), payment=(), usb=(), serial=(), bluetooth=(), midi=(), accelerometer=(), gyroscope=(), magnetometer=(), browsing-topics=()",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  // Production only: never send HSTS from a development server.
  ...(isDev
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  logging: {
    // The address of a call request holds the room code and the client id, which let a person read
    // and write in that room. `next dev` prints every request; these stay out of the terminal.
    // (Development only: a production server prints no requests. A proxy in front may still log them.)
    incomingRequests: { ignore: [/^\/api\/call\//] },
  },
  turbopack: {
    // This folder is the app. Without it Next.js looks for lock files in the folders above and warns.
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      {
        // The folder name carries the model version, so these files never change under their address.
        source: "/models/mediapipe/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // The speech model (41 MB) carries its version in the file name.
        source: "/models/stt/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      { source: "/stt/vosk-worker.js", headers: [{ key: "Content-Security-Policy", value: speechWorkerPolicy }] },
    ];
  },
};

export default nextConfig;
