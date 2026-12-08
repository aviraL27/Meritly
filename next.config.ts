import type { NextConfig } from "next";
const backend = process.env.BACKEND_ORIGIN;
const config: NextConfig = {
  poweredByHeader: false,
  async rewrites() {return backend ? [{source:"/api/:path*",destination:new URL("/api/:path*",backend).href}] : []},
  async headers() {return [{source:"/:path*",headers:[
    {key:"X-Content-Type-Options",value:"nosniff"},{key:"X-Frame-Options",value:"DENY"},
    {key:"Referrer-Policy",value:"no-referrer"},{key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"},
    {key:"Content-Security-Policy",value:"base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'"}
  ]}]}
}; export default config;
