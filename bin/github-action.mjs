#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { auditQrPayload } from '../src/engine.mjs';

const SCAN_EXTS = new Set(['.md', '.html', '.htm', '.csv', '.txt', '.json', '.yml', '.yaml', '.svg']);
const URL_EXTRACTOR_RE = /\bhttps?:\/\/[^\s"'<>)\],]+/gi;

function parseBool(val, fallback = false) {
  if (val === undefined || val === null || String(val).trim() === '') return fallback;
  const s = String(val).trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes') return true;
  if (s === 'false' || s === '0' || s === 'no') return false;
  return fallback;
}

function readActionInput(env, hyphenName, fallback = '') {
  const k1 = `INPUT_${hyphenName.toUpperCase()}`;
  const k2 = `INPUT_${hyphenName.toUpperCase().replace(/-/g, '_')}`;
  if (env[k1] !== undefined && env[k1] !== '') return env[k1];
  if (env[k2] !== undefined && env[k2] !== '') return env[k2];
  return fallback;
}

function discoverFiles(targets, workspaceDir, ignoreSet) {
  const found = [];
  const seen = new Set();

  function walk(abs, explicit) {
    if (!fs.existsSync(abs)) return;
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      if (!explicit && ignoreSet.has(path.basename(abs))) return;
      for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
        if (ignoreSet.has(e.name)) continue;
        walk(path.join(abs, e.name), false);
      }
      return;
    }
    if (!st.isFile() || seen.has(abs)) return;
    if (!SCAN_EXTS.has(path.extname(abs).toLowerCase())) return;
    seen.add(abs);
    found.push(abs);
  }

  for (const t of targets) walk(path.resolve(workspaceDir, t), true);
  return found.sort((a, b) => a.localeCompare(b));
}

export function runGitHubAction({ env = process.env, stdout = process.stdout } = {}) {
  const workspaceDir = env.GITHUB_WORKSPACE ? path.resolve(env.GITHUB_WORKSPACE) : process.cwd();
  const rawPaths = readActionInput(env, 'paths', '.');
  const failOnRansom = parseBool(readActionInput(env, 'fail-on-ransom', 'true'), true);
  const failOnShorteners = parseBool(readActionInput(env, 'fail-on-shorteners', 'false'), false);
  const failOnHomoglyphs = parseBool(readActionInput(env, 'fail-on-homoglyphs', 'true'), true);
  const ignoreSet = new Set(
    readActionInput(env, 'ignore', 'node_modules,.git,dist,build,coverage,vendor,test,tests')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const targets = rawPaths.split(/[\s,]+/).filter(Boolean);
  const files = discoverFiles(targets.length ? targets : ['.'], workspaceDir, ignoreSet);

  let ransomTraps = 0;
  let shortenerLinks = 0;
  let homoglyphLinks = 0;
  let failed = false;

  for (const abs of files) {
    const rel = path.relative(workspaceDir, abs) || path.basename(abs);
    const text = fs.readFileSync(abs, 'utf8');
    const urls = new Set(text.match(URL_EXTRACTOR_RE) || []);

    for (const u of urls) {
      if (u === 'http://www.w3.org/2000/svg') continue;
      const rep = auditQrPayload(u);
      for (const f of rep.findings) {
        if (f.id === 'RANSOM_DYNAMIC_QR_TRAP') {
          ransomTraps += 1;
          if (failOnRansom) {
            stdout.write(`::error file=${rel},title=14-Day Ransom QR Trap::${f.title} (${u})\n`);
            failed = true;
          }
        } else if (f.id === 'OPAQUE_SHORTENER_REDIRECT') {
          shortenerLinks += 1;
          if (failOnShorteners) {
            stdout.write(`::error file=${rel},title=Opaque Shortener Link::${f.title} (${u})\n`);
            failed = true;
          }
        } else if (f.id === 'PUNYCODE_HOMOGLYPH_HOST' || f.id === 'MIXED_SCRIPT_CONFUSABLE') {
          homoglyphLinks += 1;
          if (failOnHomoglyphs) {
            stdout.write(`::error file=${rel},title=QR Homoglyph Domain::${f.title} (${u})\n`);
            failed = true;
          }
        }
      }
    }
  }

  const passed = !failed;
  if (env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      env.GITHUB_OUTPUT,
      [
        `scanned-files=${files.length}`,
        `ransom-traps=${ransomTraps}`,
        `shortener-links=${shortenerLinks}`,
        `homoglyph-links=${homoglyphLinks}`,
        `passed=${passed}`,
      ].join('\n') + '\n',
      'utf8'
    );
  }

  return {
    scannedFiles: files.length,
    ransomTraps,
    shortenerLinks,
    homoglyphLinks,
    passed,
    exitCode: passed ? 0 : 1,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const res = runGitHubAction();
  process.exit(res.exitCode);
}
