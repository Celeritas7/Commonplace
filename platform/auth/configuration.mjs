const fields = [
  "version",
  "environment",
  "origin",
  "project_ref",
  "publishable_key",
  "offline_hours",
  "offline_public_jwk",
];
export function validateStagingConfiguration(value) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).some((key) => !fields.includes(key)) ||
    fields.some((key) => !Object.hasOwn(value, key)) ||
    value.version !== 1 ||
    value.environment !== "staging"
  )
    throw Error("An explicit staging configuration is required.");
  const url = new URL(value.origin);
  if (
    url.protocol !== "https:" ||
    url.origin !== value.origin ||
    url.username ||
    url.password ||
    ["celeritas7.github.io", "commonplace-gamma.vercel.app"].includes(url.hostname) ||
    !/^[a-z]{20}$/.test(value.project_ref) ||
    value.project_ref === "ulgrfumbwjovbjzjiems"
  )
    throw Error(
      "Use a separate HTTPS staging origin and the selected General_apps project or a separate staging project; Technical is not selected.",
    );
  if (!/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(value.publishable_key))
    throw Error("Only a publishable browser key is accepted.");
  if (
    !Number.isInteger(value.offline_hours) ||
    value.offline_hours < 1 ||
    value.offline_hours > 168
  )
    throw Error("Choose an offline interval from 1 to 168 hours.");
  const key = value.offline_public_jwk;
  if (
    !key ||
    typeof key !== "object" ||
    Array.isArray(key) ||
    Object.keys(key).some(
      (k) => !["kty", "crv", "x", "y", "ext", "key_ops"].includes(k),
    ) ||
    key.kty !== "EC" ||
    key.crv !== "P-256" ||
    !/^[A-Za-z0-9_-]{43}$/.test(key.x) ||
    !/^[A-Za-z0-9_-]{43}$/.test(key.y) ||
    (key.ext !== undefined && typeof key.ext !== "boolean") ||
    (key.key_ops !== undefined && JSON.stringify(key.key_ops) !== '["verify"]')
  )
    throw Error("Supply only the public P-256 offline verification key.");
  return structuredClone(value);
}
// Separate reviewed online-only configuration. It never accepts either existing
// shared project, an offline key, a route override, or a privileged key.
export function validateOnlineConfiguration(value) {
  const keys=["version","environment","origin","project_ref","publishable_key"];
  if(!value||typeof value!=="object"||Array.isArray(value)||
     Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k))||
     value.version!==1||value.environment!=="excel-online")
    throw Error("Explicit isolated Excel online configuration required.");
  const url=new URL(value.origin);
  if(url.protocol!=="https:"||url.origin!==value.origin||url.username||url.password||
     ["celeritas7.github.io","commonplace-gamma.vercel.app"].includes(url.hostname)||
     typeof value.project_ref!=="string"||!(/^[a-z]{20}$/).test(value.project_ref)||
     ["wylxvmkcrexwfpjpbhyy","ulgrfumbwjovbjzjiems"].includes(value.project_ref)||
     typeof value.publishable_key!=="string"||!(/^sb_publishable_[A-Za-z0-9_-]{10,200}$/).test(value.publishable_key))
    throw Error("Use only the approved separate HTTPS origin and learner project publishable key.");
  return structuredClone(value);
}
export function validateAuthConfiguration(value) {
  return value?.environment==="excel-online"
    ? validateOnlineConfiguration(value)
    : validateStagingConfiguration(value);
}
export const projectNamespace = (config) =>
  (config.environment==="excel-online" ? "commonplace-excel-online-" : "commonplace-staging-") + config.project_ref;
export function stagingClientOptions(config) {
  return {
    auth: {
      flowType: "pkce",
      detectSessionInUrl: false,
      persistSession: true,
      autoRefreshToken: true,
      storageKey: "cp:" + projectNamespace(config) + ":auth",
    },
  };
}
