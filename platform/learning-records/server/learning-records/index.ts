// Explicit R4-4 candidate only. This directory is not installed by the existing
// Edge packager or any hosted deployment workflow.
import { createClient } from "@supabase/supabase-js";
import { createCentralTransportHandler } from "../../central-transport-handler.mjs";

const url = Deno.env.get("SUPABASE_URL")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
Deno.serve(createCentralTransportHandler({
  origin: Deno.env.get("COMMONPLACE_APP_ORIGIN"),
  namespace: Deno.env.get("COMMONPLACE_PROJECT_NAMESPACE"),
  clients: (authorization: string) => ({
    user: createClient(url, anon, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    service: createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  }),
}));
