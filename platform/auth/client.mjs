import { authConfiguration } from "./config.mjs";
import {
  validateAuthConfiguration,
  stagingClientOptions,
} from "./configuration.mjs";
const config = validateAuthConfiguration(authConfiguration);
if (location.origin !== config.origin)
  throw Error("Open the reviewed sign-in address.");
// Bundled from the pinned npm package by prepare-staging; never loaded from a CDN.
const { createClient } = await import("../vendor/supabase.mjs");
export const client = createClient(
  `https://${config.project_ref}.supabase.co`,
  config.publishable_key,
  stagingClientOptions(config),
);
await client.auth.initialize();
