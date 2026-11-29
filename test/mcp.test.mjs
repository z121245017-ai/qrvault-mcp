import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TOOLS, createJsonRpcHandler, executeTool } from '../src/mcpServer.mjs';
import { runGitHubAction } from '../bin/github-action.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, '..', 'bin', 'qrvault-mcp.mjs');

test('1. Tool schemas enforce strict additionalProperties: false and explicit safety annotations', () => {
  assert.equal(TOOLS.length, 4);
  for (const t of TOOLS) {
    assert.ok(t.description.length >= 40);
    assert.equal(t.inputSchema.additionalProperties, false);
    assert.equal(typeof t.annotations.readOnlyHint, 'boolean');
    assert.equal(typeof t.annotations.destructiveHint, 'boolean');
    assert.equal(typeof t.annotations.idempotentHint, 'boolean');
  }
});

test('2. audit_qr_url_and_prepress flags 14-day ransom host and inverted dark-background polarity', async () => {
  const ransomRep = await executeTool('audit_qr_url_and_prepress', {
    payload: 'https://qrco.de/bfMenuTrial14',
    fgColor: '#FFFFFF',
    bgColor: '#000000',
  });
  assert.equal(ransomRep.urlAudit.riskLevel, 'CRITICAL');
  assert.equal(ransomRep.prePressContrast.isInvertedPolarity, true);
  assert.equal(ransomRep.readyForPrint, false);

  const safeRep = await executeTool('audit_qr_url_and_prepress', {
    payload: 'https://bistro.example.com/menu',
    ecLevel: 'H',
    fgColor: '#141821',
    bgColor: '#FFFFFF',
    logoAreaPct: 8,
  });
  assert.equal(safeRep.readyForPrint, true);
  assert.ok(safeRep.logoOcclusionBudget.remainingSafetyMarginPct >= 45);
});

test('3. compile_permanent_qr_asset + clean_qr_tracking_url + compile_a4_batch_sticker_sheet work offline', async () => {
  const cleaned = await executeTool('clean_qr_tracking_url', {
    url: 'http://bistro.example.com/menu?utm_source=ig&fbclid=IwAR1234567890&table=5',
    upgradeHttps: true,
  });
  assert.equal(cleaned.cleaned, 'https://bistro.example.com/menu?table=5');
  assert.ok(cleaned.bytesSaved > 20);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qrvault-mcp-test-'));
  const pngPath = path.join(tmp, 'qr.png');
  const asset = await executeTool('compile_permanent_qr_asset', {
    kind: 'url',
    payload: 'https://bistro.example.com/menu?table=5',
    ecLevel: 'H',
    logoText: 'BN',
    outputPngPath: pngPath,
    returnPngBase64: true,
  });
  assert.ok(asset.svg.startsWith('<svg'));
  assert.ok(fs.existsSync(pngPath));
  assert.ok(asset.pngBase64.length > 100);

  // Verify macOS CoreImage decodes the generated 300-DPI PNG verbatim
  if (process.platform === 'darwin' && fs.existsSync('/usr/bin/swift')) {
    const swift = `
import Foundation
import CoreImage
let u = URL(fileURLWithPath: CommandLine.arguments[1])
let img = CIImage(contentsOf: u)!
let det = CIDetector(ofType: CIDetectorTypeQRCode, context: CIContext(), options: [CIDetectorAccuracy: CIDetectorAccuracyHigh])!
for f in det.features(in: img) {
  if let q = f as? CIQRCodeFeature, let s = q.messageString { print(s); exit(0) }
}
exit(1)
`;
    const decoded = execFileSync('/usr/bin/swift', ['-e', swift, pngPath], { encoding: 'utf8' }).trim();
    assert.equal(decoded, 'https://bistro.example.com/menu?table=5');
  }

  const sheet = await executeTool('compile_a4_batch_sticker_sheet', {
    csvText: 'label,payload,sublabel\n"Table 01",https://bistro.example.com/t/1,"Window"\n',
    columns: 3,
  });
  assert.equal(sheet.stickerCount, 1);
  assert.equal(sheet.unsafeRowCount, 0);
  assert.ok(sheet.sheetSvg.includes('width="210mm"'));
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('4. JSON-RPC handler supports initialize, tools, prompts, and resources', async () => {
  const handle = createJsonRpcHandler();
  const init = await handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.ok(init.result.instructions.length >= 40);
  const prompts = await handle({ jsonrpc: '2.0', id: 2, method: 'prompts/list' });
  assert.equal(prompts.result.prompts.length, 2);
  const resources = await handle({ jsonrpc: '2.0', id: 3, method: 'resources/list' });
  assert.equal(resources.result.resources.length, 1);
  const readRes = await handle({
    jsonrpc: '2.0',
    id: 4,
    method: 'resources/read',
    params: { uri: 'qrvault://rules/ransom-qr-trap-catalog' },
  });
  assert.ok(readRes.result.contents[0].text.includes('qrco.de'));
});

test('5. Live child-process stdio supports both NDJSON and Content-Length framing', async () => {
  const child = spawn(process.execPath, [BIN_PATH], { stdio: ['pipe', 'pipe', 'pipe'] });
  const chunks = [];
  child.stdout.on('data', (c) => chunks.push(c));

  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'ping' })}\n`);
  const clBody = Buffer.from(JSON.stringify({ jsonrpc: '2.0', id: 11, method: 'tools/list' }), 'utf8');
  child.stdin.write(`Content-Length: ${clBody.length}\r\n\r\n`);
  child.stdin.write(clBody);

  await new Promise((r) => setTimeout(r, 140));
  child.kill();
  const out = Buffer.concat(chunks).toString('utf8');
  assert.ok(out.includes('"id":10'));
  assert.ok(out.includes('Content-Length:'));
  assert.ok(out.includes('audit_qr_url_and_prepress'));
});

test('6. GitHub Action flags 14-day ransom QR URLs in CSV and passes clean permanent CSV', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qrvault-action-'));
  const badCsv = path.join(tmp, 'bad.csv');
  const goodCsv = path.join(tmp, 'good.csv');
  const outFile = path.join(tmp, 'gh_out.txt');
  fs.writeFileSync(badCsv, 'label,payload\nMenu,https://qrco.de/bfRansom99\n', 'utf8');
  fs.writeFileSync(goodCsv, 'label,payload\nMenu,https://bistro.example.com/menu\n', 'utf8');

  const logs = [];
  const resFail = runGitHubAction({
    env: { GITHUB_WORKSPACE: tmp, GITHUB_OUTPUT: outFile, INPUT_PATHS: 'bad.csv' },
    stdout: { write: (s) => logs.push(s) },
  });
  assert.equal(resFail.passed, false);
  assert.equal(resFail.ransomTraps, 1);
  assert.ok(logs.some((l) => l.includes('::error')));

  const resPass = runGitHubAction({
    env: { GITHUB_WORKSPACE: tmp, INPUT_PATHS: 'good.csv' },
    stdout: { write: () => {} },
  });
  assert.equal(resPass.passed, true);
  fs.rmSync(tmp, { recursive: true, force: true });
});
