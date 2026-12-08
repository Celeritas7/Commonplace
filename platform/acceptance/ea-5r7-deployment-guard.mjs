import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// Publication must be explicitly permitted; missing or malformed settings
// never authorize a GitHub Actions write or a Pages rebuild request.
export function automaticMainPublicationAllowed(config) {
  const value = config?.git?.deploymentEnabled;
  if (value === true) return true;
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.hasOwn(value, 'main') && value.main === true;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
  console.log('allowed=' + automaticMainPublicationAllowed(config));
}
