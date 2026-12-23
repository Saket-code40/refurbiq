import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import analyzeHandler from "./api/analyze.js";

// Dev-only shim: plain `vite dev` has no serverless runtime, so this
// middleware exposes POST /api/analyze with the same handler that Vercel
// runs in production. GEMINI_API_KEY comes from frontend/.env.
function devApiShim() {
  return {
    name: "dev-api-shim",
    configureServer(server) {
      server.middlewares.use("/api/analyze", (req, res) => {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", async () => {
          let parsed = {};
          try {
            parsed = JSON.parse(body || "{}");
          } catch {
            parsed = {};
          }
          // Minimal express-style res shim for the Vercel handler.
          const wrapped = {
            status(code) {
              res.statusCode = code;
              return this;
            },
            json(obj) {
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify(obj));
            },
          };
          try {
            await analyzeHandler({ method: req.method, body: parsed }, wrapped);
          } catch (err) {
            console.error("dev api shim error:", err);
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Dev API shim failed" }));
          }
        });
      });
    },
  };
}

// base: "./" keeps the build portable across Vercel / Netlify / GitHub Pages.
export default defineConfig(({ mode }) => {
  // Empty prefix also reads non-VITE_ vars so the dev API shim can see
  // GEMINI_API_KEY; Vite still never exposes it to client-side code.
  const env = loadEnv(mode, process.cwd(), "");
  if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) {
    process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
  }

  return {
    plugins: [react(), devApiShim()],
    // Absolute base: the data files are fetched at runtime by the app, and a
    // relative base ("../") would resolve them against the current route
    // (e.g. /verdict/data/x.json) and break on every non-root page.
    // For a sub-path deploy (GitHub Pages), set base to "/<repo>/".
    base: "/",
  };
});