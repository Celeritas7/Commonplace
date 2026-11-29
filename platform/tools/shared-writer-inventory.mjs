// Read-only source evidence. This is a lexical inventory, not an authorization engine.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {lstat, readFile} from 'node:fs/promises';
import {isUtf8} from 'node:buffer';
import {resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

export const rules = Object.freeze({
  relation: /\b(?:akatsuki_state|akatsuki_places|calendar_app_sukkiri)\b/,
  routine: /\bakatsuki_(?:place_(?:add|edit|retire|restore|here)|restore_state|sukkiri_shred)\b/,
  document: /\b(?:task_tags|roadmap_now|purchase_plan|calapp_sukkiri)\b/,
  caller: /\b(?:addPlace|editPlace|retirePlace|planShop|clearPlan|syncSukkiri|syncCycles|syncGarbage|correctTag|writeGuesses|clearSuggestion)\s*\(/,
  sdk: /\bhub\s*\??\.\s*(?:put|remove|tag|suggest)\s*\(/,
  actor: /x-akatsuki-app/,
});
const extensions = /\.(?:js|mjs|cjs|jsx|ts|tsx|html|sql)$/i;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (root, args) => execFileSync('git', ['-C', root, ...args], {encoding:'utf8', maxBuffer:32*1024*1024});
const prefixMatch = (path, prefix) => prefix.endsWith('/') ? path.startsWith(prefix) : path === prefix;

export function scanText(text) {
  const matches = [];
  for (const [rule, pattern] of Object.entries(rules)) {
    const lines = text.split('\n').flatMap((line, i) => pattern.test(line) ? [i+1] : []);
    if (lines.length) matches.push({rule, lines});
  }
  return matches;
}

export async function scanRepository(root, source) {
  root = resolve(root);
  const files = [], excluded = [], unreadable = [];
  for (const path of git(root, ['ls-files','-z']).split('\0').filter(Boolean).sort()) {
    if (!extensions.test(path)) continue;
    if ((source.exclude ?? []).some(prefix => prefixMatch(path, prefix))) {
      excluded.push(path); continue;
    }
    const absolute = resolve(root,path);
    if (!absolute.startsWith(root+sep)) throw new Error('Source path escapes checkout');
    const stat = await lstat(absolute); // A tracked deletion must fail, not disappear.
    if (!stat.isFile()) throw new Error('Source must be a regular file: '+path);
    const bytes = await readFile(absolute);
    if (!isUtf8(bytes)) { unreadable.push(path); continue; }
    const matches = scanText(bytes.toString('utf8'));
    if (matches.length) files.push({path,sha256:sha256(bytes),matches});
  }
  return {files,excluded,unreadable};
}

export async function verifyInventory(manifest, roots, {requireHead = true} = {}) {
  if (manifest.version !== 1 || !Array.isArray(manifest.sources) || !manifest.sources.length) throw new Error('Invalid source manifest');
  const failures = [], checked = [];
  const ids = manifest.sources.map(s=>s.repository);
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate source repository');
  for (const id of Object.keys(roots)) if (!ids.includes(id)) failures.push('Unknown source: '+id);
  for (const source of manifest.sources) {
    const root = roots[source.repository];
    if (!root) { failures.push('Missing checkout: '+source.repository); continue; }
    if (!/^[0-9a-f]{40}$/.test(source.commit)) { failures.push('Unpinned source: '+source.repository); continue; }
    try {
      const head = git(root,['rev-parse','HEAD']).trim();
      if (requireHead && head !== source.commit) failures.push('Commit changed: '+source.repository);
      const observed = await scanRepository(root,source);
      if (observed.unreadable.length) failures.push('Unreadable source: '+source.repository);
      const wanted = new Map(source.files.map(f=>[f.path,f]));
      if (wanted.size !== source.files.length) failures.push('Duplicate file: '+source.repository);
      for (const file of observed.files) {
        const prior = wanted.get(file.path);
        if (!prior) failures.push('Unreviewed reference: '+source.repository+'/'+file.path);
        else if (JSON.stringify(prior) !== JSON.stringify(file)) failures.push('Source changed: '+source.repository+'/'+file.path);
        wanted.delete(file.path);
      }
      for (const path of wanted.keys()) failures.push('Reference removed: '+source.repository+'/'+path);
      if (JSON.stringify(observed.excluded) !== JSON.stringify(source.excluded)) failures.push('Exclusion set changed: '+source.repository);
      checked.push({repository:source.repository,head,files:observed.files.length,excluded:observed.excluded.length});
    } catch (error) { failures.push(source.repository+': '+error.message); }
  }
  return {status:failures.length ? 'review-required' : 'source-pins-match',
    authorization:'none', deployment:'unverified', checked, failures};
}

async function main(args) {
  if (args.length !== 2) throw new Error('Usage: node tools/shared-writer-inventory.mjs <inventory.json> <checkout-map.json>');
  const manifest = JSON.parse(await readFile(resolve(args[0]),'utf8'));
  const roots = JSON.parse(await readFile(resolve(args[1]),'utf8'));
  const result = await verifyInventory(manifest,roots);
  console.log(JSON.stringify(result,null,2));
  if (result.failures.length) process.exitCode = 1;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
}
