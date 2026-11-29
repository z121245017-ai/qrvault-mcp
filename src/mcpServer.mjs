import fs from 'node:fs';
import path from 'node:path';
import {
  DYNAMIC_RANSOM_HOSTS,
  ENGINE_VERSION,
  LINK_SHORTENER_HOSTS,
  TRACKING_QUERY_PARAMS,
  auditPrePressContrast,
  auditQrPayload,
  calculateLogoOcclusionBudget,
  cleanTrackingUrl,
  compileMailtoPayload,
  compileTelPayload,
  compileVcardPayload,
  compileWifiPayload,
  encodeQrSymbol,
  parseBatchCsvRows,
  renderA4PrintSheetSvg,
  renderQrPngBytes,
  renderQrSvg,
} from './engine.mjs';

export const SERVER_VERSION = ENGINE_VERSION;

export const SERVER_INSTRUCTIONS =
  'Use qrvault-mcp to audit QR URLs offline for 60+ 14-day expiring dynamic-QR redirect traps (qrco.de, scanova.io, me-qr.com), link shorteners, and xn-- homoglyphs; verify pre-press WCAG >= 4.5:1 contrast, dark-background polarity, and EC Level H center-logo Reed-Solomon budgets; and compile permanent ISO/IEC 18004 vector SVGs, 300-DPI PNGs, and A4 batch sticker sheets.';

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const WRITE_OPT_IN_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const TRAP_CATALOG = {
  version: SERVER_VERSION,
  dynamicRansomHostCount: DYNAMIC_RANSOM_HOSTS.length,
  linkShortenerHostCount: LINK_SHORTENER_HOSTS.length,
  dynamicRansomHosts: DYNAMIC_RANSOM_HOSTS,
  linkShortenerHosts: LINK_SHORTENER_HOSTS,
  strippedTrackingParams: TRACKING_QUERY_PARAMS,
};

export const TOOLS = [
  {
    name: 'audit_qr_url_and_prepress',
    description:
      'Audits a QR URL or static payload for 60+ expiring 14-day dynamic-QR SaaS redirectors, link shorteners, punycode xn-- homoglyphs, tracking clutter, WCAG >= 4.5:1 contrast, inverted dark-background polarity, and EC Level H center-logo Reed-Solomon codeword budget.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        payload: {
          type: 'string',
          description:
            'URL, WIFI:, BEGIN:VCARD, mailto:, tel:, or text string to audit before printing.',
        },
        ecLevel: {
          type: 'string',
          enum: ['L', 'M', 'Q', 'H'],
          description:
            'ISO/IEC 18004 error correction level ("L", "M", "Q", or "H"; defaults to "H").',
        },
        fgColor: {
          type: 'string',
          description:
            'Foreground module hex color (must be darker than background for standard QR reflectance; defaults to "#141821").',
        },
        bgColor: {
          type: 'string',
          description:
            'Background paper/quiet-zone hex color (defaults to "#FFFFFF").',
        },
        quietZoneModules: {
          type: 'number',
          description:
            'Quiet-zone margin width in QR modules around all 4 sides (ISO/IEC 18004 requires >= 4; defaults to 4).',
        },
        physicalSizeMm: {
          type: 'number',
          description:
            'Printed sticker width in millimeters used to check minimum module width and scan distance (defaults to 28).',
        },
        logoAreaPct: {
          type: 'number',
          description:
            'Requested center-logo cutout percentage (0..30) evaluated against Reed-Solomon error correction capacity (defaults to 0 when no center logo is used).',
        },
      },
      required: ['payload'],
    },
  },
  {
    name: 'compile_permanent_qr_asset',
    description:
      'Compiles a permanent static ISO/IEC 18004 QR code (direct URL, Wi-Fi WPA, vCard 3.0, mailto, tel, or text) into a crisp vector SVG and optional 300-DPI binary PNG with zero third-party redirect dependencies.',
    annotations: WRITE_OPT_IN_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        kind: {
          type: 'string',
          enum: ['url', 'text', 'wifi', 'vcard', 'mailto', 'tel'],
          description:
            'Payload schema to compile ("url", "text", "wifi", "vcard", "mailto", or "tel"; defaults to "url").',
        },
        payload: {
          type: 'string',
          description:
            'Direct URL, text, email, or phone number (used when kind is "url", "text", "mailto", or "tel").',
        },
        stripTracking: {
          type: 'boolean',
          description:
            'When true (default for kind="url"), strips utm_*, fbclid, gclid, and spm tracking clutter before encoding.',
        },
        wifi: {
          type: 'object',
          additionalProperties: false,
          description: 'Structured Wi-Fi parameters when kind="wifi".',
          properties: {
            ssid: { type: 'string', description: 'Wireless network SSID.' },
            password: { type: 'string', description: 'Wireless password.' },
            security: { type: 'string', enum: ['WPA', 'WEP', 'nopass'], description: 'Encryption mode.' },
            hidden: { type: 'boolean', description: 'Whether SSID broadcast is hidden.' },
          },
        },
        vcard: {
          type: 'object',
          additionalProperties: false,
          description: 'Structured vCard 3.0 contact fields when kind="vcard".',
          properties: {
            fullName: { type: 'string' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            org: { type: 'string' },
            title: { type: 'string' },
            phone: { type: 'string' },
            email: { type: 'string' },
            url: { type: 'string' },
            address: { type: 'string' },
          },
        },
        ecLevel: {
          type: 'string',
          enum: ['L', 'M', 'Q', 'H'],
          description: 'Error correction level (defaults to "H" when logoText is set, else "M").',
        },
        mask: {
          type: 'number',
          description: 'Optional explicit ISO/IEC 18004 mask pattern (0..7); omit for automatic N1..N4 minimum-penalty selection.',
        },
        fgColor: { type: 'string', description: 'Module hex color (defaults to "#141821").' },
        bgColor: { type: 'string', description: 'Background hex color (defaults to "#FFFFFF").' },
        logoText: {
          type: 'string',
          description: 'Optional 1–4 character center monogram rendered inside a Reed-Solomon safe cutout.',
        },
        logoAreaPct: {
          type: 'number',
          description: 'Target center cutout area percentage when logoText is provided (defaults to 12).',
        },
        outputSvgPath: {
          type: 'string',
          description: 'Optional local filesystem path where the compiled vector .svg file should be written.',
        },
        outputPngPath: {
          type: 'string',
          description: 'Optional local filesystem path where the 300-DPI binary .png file should be written.',
        },
        returnPngBase64: {
          type: 'boolean',
          description: 'When true, includes the 300-DPI binary PNG encoded as Base64 in the JSON response.',
        },
      },
    },
  },
  {
    name: 'compile_a4_batch_sticker_sheet',
    description:
      'Audits multi-row CSV sticker entries ("label,payload,sublabel") for 14-day ransom-QR traps and compiles a crop-marked 210x297mm (300-DPI) A4 vector SVG label sheet that never expires.',
    annotations: WRITE_OPT_IN_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        csvText: {
          type: 'string',
          description: 'Inline CSV text containing sticker rows (e.g., "label,payload,sublabel").',
        },
        csvPath: {
          type: 'string',
          description: 'Optional local filesystem path to a .csv file when csvText is omitted.',
        },
        sheetTitle: {
          type: 'string',
          description: 'Header title printed at the top of the A4 sticker sheet.',
        },
        columns: {
          type: 'number',
          description: 'Number of sticker columns across the 210mm A4 width (2..4, defaults to 3).',
        },
        ecLevel: {
          type: 'string',
          enum: ['L', 'M', 'Q', 'H'],
          description: 'Error correction level applied to every sticker (defaults to "H").',
        },
        logoText: {
          type: 'string',
          description: 'Optional 1–4 character center monogram applied across stickers.',
        },
        outputSvgPath: {
          type: 'string',
          description: 'Optional destination file path for the compiled A4 vector .svg sheet.',
        },
      },
    },
  },
  {
    name: 'clean_qr_tracking_url',
    description:
      'Strips 25+ tracking parameters (utm_*, fbclid, gclid, spm, _hsenc) and optionally upgrades cleartext http:// to https://, returning exact byte savings and ISO/IEC 18004 QR version reduction.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        url: {
          type: 'string',
          description: 'Input HTTP/HTTPS URL to sanitize for lower-density QR printing.',
        },
        upgradeHttps: {
          type: 'boolean',
          description: 'When true (default), upgrades public cleartext http:// URLs to https://.',
        },
        ecLevel: {
          type: 'string',
          enum: ['L', 'M', 'Q', 'H'],
          description: 'Error correction level used to compare before/after QR matrix versions (defaults to "H").',
        },
      },
      required: ['url'],
    },
  },
];

export const PROMPTS = [
  {
    name: 'audit-print-qr-before-press',
    description:
      'Audit a candidate QR destination URL and color palette for 14-day ransom redirects, punycode homoglyphs, inverted dark-background polarity, and center-logo safety.',
    arguments: [
      {
        name: 'payload',
        description: 'Candidate QR URL or payload string.',
        required: true,
      },
    ],
  },
  {
    name: 'compile-permanent-a4-sticker-sheet',
    description:
      'Compile a CSV table of table numbers, Wi-Fi credentials, or packaging URLs into a permanent 300-DPI A4 vector SVG print sheet.',
    arguments: [
      {
        name: 'csvPath',
        description: 'Path to the CSV sticker table.',
        required: true,
      },
      {
        name: 'outputSvgPath',
        description: 'Output path for the A4 vector SVG print sheet.',
        required: false,
      },
    ],
  },
];

export const RESOURCES = [
  {
    uri: 'qrvault://rules/ransom-qr-trap-catalog',
    name: 'QrVault 14-Day Expiring Dynamic-QR & Shortener Hazard Catalog',
    description:
      'Curated domain inventory of expiring dynamic-QR SaaS redirectors, opaque link shorteners, and stripped tracking query parameters.',
    mimeType: 'application/json',
  },
];

const RESOURCE_CONTENTS = {
  'qrvault://rules/ransom-qr-trap-catalog': JSON.stringify(TRAP_CATALOG, null, 2),
};

export async function executeTool(toolName, args = {}) {
  if (toolName === 'audit_qr_url_and_prepress') {
    const payload = String(args.payload || '').trim();
    if (!payload) throw new Error('Missing required "payload" string.');
    const ecLevel = String(args.ecLevel || 'H').toUpperCase();
    const urlAudit = auditQrPayload(payload, { ecLevel });
    const sym = encodeQrSymbol(urlAudit.cleanedUrl || payload, { ecLevel });
    const contrast = auditPrePressContrast({
      fgColor: args.fgColor || '#141821',
      bgColor: args.bgColor || '#FFFFFF',
      quietZoneModules: args.quietZoneModules !== undefined ? Number(args.quietZoneModules) : 4,
      physicalSizeMm: args.physicalSizeMm !== undefined ? Number(args.physicalSizeMm) : 28,
      version: sym.version,
    });
    const logoBudget = calculateLogoOcclusionBudget({
      version: sym.version,
      ecLevel,
      logoAreaPct: args.logoAreaPct !== undefined ? Number(args.logoAreaPct) : 0,
    });
    return {
      urlAudit,
      isoSymbol: {
        version: sym.version,
        size: sym.size,
        ecLevel: sym.ecLevel,
        mask: sym.mask,
        penalty: sym.penalty,
      },
      prePressContrast: contrast,
      logoOcclusionBudget: logoBudget,
      readyForPrint: urlAudit.isPermanentSafe && contrast.passedPrePress && logoBudget.safeForPrint,
    };
  }

  if (toolName === 'compile_permanent_qr_asset') {
    const kind = String(args.kind || 'url').toLowerCase();
    let finalPayload = '';
    if (kind === 'wifi') {
      finalPayload = compileWifiPayload(args.wifi || {});
    } else if (kind === 'vcard') {
      finalPayload = compileVcardPayload(args.vcard || {});
    } else if (kind === 'mailto') {
      finalPayload = compileMailtoPayload({ email: args.payload });
    } else if (kind === 'tel') {
      finalPayload = compileTelPayload(args.payload);
    } else if (kind === 'url') {
      const raw = String(args.payload || '').trim();
      if (!raw) throw new Error('Provide "payload" URL when kind="url".');
      finalPayload = args.stripTracking !== false ? cleanTrackingUrl(raw, { upgradeHttps: false }).cleaned : raw;
    } else {
      finalPayload = String(args.payload || '');
      if (!finalPayload) throw new Error('Provide non-empty "payload".');
    }

    const logoText = args.logoText ? String(args.logoText).trim().slice(0, 4) : '';
    const ecLevel = args.ecLevel ? String(args.ecLevel).toUpperCase() : logoText ? 'H' : 'M';
    const fgColor = args.fgColor || '#141821';
    const bgColor = args.bgColor || '#FFFFFF';
    const logoAreaPct = args.logoAreaPct !== undefined ? Number(args.logoAreaPct) : 12;

    const sym = encodeQrSymbol(finalPayload, {
      ecLevel,
      mask: args.mask,
      minVersion: logoText ? 3 : 1,
    });
    const svg = renderQrSvg(finalPayload, {
      ecLevel,
      mask: args.mask,
      fgColor,
      bgColor,
      logoText,
      logoAreaPct,
    });
    const audit = auditQrPayload(finalPayload, { ecLevel });

    let writtenSvgPath = null;
    if (typeof args.outputSvgPath === 'string' && args.outputSvgPath.trim()) {
      writtenSvgPath = path.resolve(args.outputSvgPath.trim());
      fs.mkdirSync(path.dirname(writtenSvgPath), { recursive: true });
      fs.writeFileSync(writtenSvgPath, svg, 'utf8');
    }

    let writtenPngPath = null;
    let pngBase64 = null;
    if ((typeof args.outputPngPath === 'string' && args.outputPngPath.trim()) || args.returnPngBase64) {
      const pngBytes = renderQrPngBytes(finalPayload, {
        ecLevel,
        mask: args.mask,
        fgColor,
        bgColor,
        logoCutout: Boolean(logoText),
        logoAreaPct,
        dpi: 300,
      });
      if (typeof args.outputPngPath === 'string' && args.outputPngPath.trim()) {
        writtenPngPath = path.resolve(args.outputPngPath.trim());
        fs.mkdirSync(path.dirname(writtenPngPath), { recursive: true });
        fs.writeFileSync(writtenPngPath, Buffer.from(pngBytes));
      }
      if (args.returnPngBase64) {
        pngBase64 = Buffer.from(pngBytes).toString('base64');
      }
    }

    const out = {
      kind,
      encodedPayload: finalPayload,
      version: sym.version,
      size: sym.size,
      ecLevel: sym.ecLevel,
      mask: sym.mask,
      riskLevel: audit.riskLevel,
      isPermanentSafe: audit.isPermanentSafe,
      outputSvgPath: writtenSvgPath,
      outputPngPath: writtenPngPath,
      svg,
    };
    if (pngBase64) out.pngBase64 = pngBase64;
    return out;
  }

  if (toolName === 'compile_a4_batch_sticker_sheet') {
    let rawCsv = typeof args.csvText === 'string' ? args.csvText : '';
    if (!rawCsv.trim() && typeof args.csvPath === 'string' && args.csvPath.trim()) {
      const abs = path.resolve(args.csvPath.trim());
      if (!fs.existsSync(abs)) throw new Error(`CSV file not found: ${args.csvPath}`);
      rawCsv = fs.readFileSync(abs, 'utf8');
    }
    if (!rawCsv.trim()) {
      throw new Error('Provide either "csvText" or "csvPath".');
    }

    const rows = parseBatchCsvRows(rawCsv);
    const ecLevel = String(args.ecLevel || 'H').toUpperCase();
    const rowAudits = rows.map((r) => ({
      index: r.index,
      label: r.label,
      payload: r.payload,
      ...auditQrPayload(r.payload, { ecLevel }),
    }));
    const sheetSvg = renderA4PrintSheetSvg(rows, {
      sheetTitle: args.sheetTitle || 'QrVault Permanent Static Print Sheet (A4 · 300 DPI)',
      columns: args.columns !== undefined ? Number(args.columns) : 3,
      ecLevel,
      logoText: args.logoText || '',
    });

    let writtenSvgPath = null;
    if (typeof args.outputSvgPath === 'string' && args.outputSvgPath.trim()) {
      writtenSvgPath = path.resolve(args.outputSvgPath.trim());
      fs.mkdirSync(path.dirname(writtenSvgPath), { recursive: true });
      fs.writeFileSync(writtenSvgPath, sheetSvg, 'utf8');
    }

    return {
      stickerCount: rows.length,
      unsafeRowCount: rowAudits.filter((a) => !a.isPermanentSafe).length,
      outputSvgPath: writtenSvgPath,
      rowAudits,
      sheetSvg,
    };
  }

  if (toolName === 'clean_qr_tracking_url') {
    const rawUrl = String(args.url || '').trim();
    if (!rawUrl) throw new Error('Provide "url".');
    const ecLevel = String(args.ecLevel || 'H').toUpperCase();
    const cleaned = cleanTrackingUrl(rawUrl, { upgradeHttps: args.upgradeHttps !== false });
    const beforeSym = encodeQrSymbol(rawUrl, { ecLevel });
    const afterSym = encodeQrSymbol(cleaned.cleaned, { ecLevel });
    return {
      ...cleaned,
      ecLevel,
      versionBefore: beforeSym.version,
      sizeBefore: beforeSym.size,
      versionAfter: afterSym.version,
      sizeAfter: afterSym.size,
      modulesReduced: beforeSym.size * beforeSym.size - afterSym.size * afterSym.size,
    };
  }

  throw new Error(`Unknown tool: ${toolName}`);
}

export function createJsonRpcHandler() {
  return async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object' || !msg.method) return null;
    const { id, method, params } = msg;
    if (id === undefined || id === null) return null;

    try {
      if (method === 'initialize') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: params?.protocolVersion || '2024-11-05',
            capabilities: { tools: {}, prompts: {}, resources: {} },
            serverInfo: { name: 'qrvault-mcp', version: SERVER_VERSION },
            instructions: SERVER_INSTRUCTIONS,
          },
        };
      }
      if (method === 'ping' || method === 'logging/setLevel') {
        return { jsonrpc: '2.0', id, result: {} };
      }
      if (method === 'tools/list') {
        return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
      }
      if (method === 'prompts/list') {
        return { jsonrpc: '2.0', id, result: { prompts: PROMPTS } };
      }
      if (method === 'prompts/get') {
        const found = PROMPTS.find((p) => p.name === params?.name);
        if (!found) {
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: `Unknown prompt: ${params?.name}` },
          };
        }
        const pArg = params?.arguments?.payload || 'https://example.com/menu';
        const cArg = params?.arguments?.csvPath || './stickers.csv';
        const oArg = params?.arguments?.outputSvgPath || './stickers-a4.svg';
        const text =
          found.name === 'audit-print-qr-before-press'
            ? `Run audit_qr_url_and_prepress on "${pArg}" to check for 14-day ransom-QR redirect traps, punycode homoglyphs, WCAG contrast, inverted dark-background polarity, and EC Level H logo occlusion safety.`
            : `Run compile_a4_batch_sticker_sheet on "${cArg}" (outputSvgPath: "${oArg}") to audit every row and generate a permanent 300-DPI A4 vector SVG print sheet.`;
        return {
          jsonrpc: '2.0',
          id,
          result: {
            description: found.description,
            messages: [{ role: 'user', content: { type: 'text', text } }],
          },
        };
      }
      if (method === 'resources/list') {
        return { jsonrpc: '2.0', id, result: { resources: RESOURCES } };
      }
      if (method === 'resources/read') {
        const uri = params?.uri;
        const meta = RESOURCES.find((r) => r.uri === uri);
        if (!meta || !(uri in RESOURCE_CONTENTS)) {
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: `Unknown resource URI: ${uri}` },
          };
        }
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{ uri: meta.uri, mimeType: meta.mimeType, text: RESOURCE_CONTENTS[uri] }],
          },
        };
      }
      if (method === 'resources/templates/list') {
        return { jsonrpc: '2.0', id, result: { resourceTemplates: [] } };
      }
      if (method === 'tools/call') {
        const output = await executeTool(params?.name, params?.arguments || {});
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
          },
        };
      }
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32000, message: err?.message || String(err) },
      };
    }
  };
}

export function startStdioServer(stdin = process.stdin, stdout = process.stdout) {
  const handle = createJsonRpcHandler();
  let buffer = Buffer.alloc(0);
  let processing = false;

  async function processBuffer() {
    if (processing) return;
    processing = true;
    try {
      while (buffer.length > 0) {
        let trimIdx = 0;
        while (
          trimIdx < buffer.length &&
          (buffer[trimIdx] === 13 || buffer[trimIdx] === 10 || buffer[trimIdx] === 32 || buffer[trimIdx] === 9)
        ) {
          trimIdx += 1;
        }
        if (trimIdx > 0) {
          buffer = buffer.subarray(trimIdx);
          if (buffer.length === 0) return;
        }

        const headStr = buffer.subarray(0, Math.min(buffer.length, 64)).toString('utf8');
        if (/^Content-Length:/i.test(headStr)) {
          const sepIdx = buffer.indexOf('\r\n\r\n');
          if (sepIdx === -1) return;
          const headerText = buffer.subarray(0, sepIdx).toString('utf8');
          const m = headerText.match(/Content-Length:\s*(\d+)/i);
          if (!m) {
            buffer = Buffer.alloc(0);
            return;
          }
          const len = Number(m[1]);
          const bodyStart = sepIdx + 4;
          if (buffer.length < bodyStart + len) return;
          const bodyBuf = buffer.subarray(bodyStart, bodyStart + len);
          buffer = buffer.subarray(bodyStart + len);
          const msg = JSON.parse(bodyBuf.toString('utf8'));
          const reply = await handle(msg);
          if (reply) {
            const payload = Buffer.from(JSON.stringify(reply), 'utf8');
            stdout.write(`Content-Length: ${payload.length}\r\n\r\n`);
            stdout.write(payload);
          }
        } else {
          const nlIdx = buffer.indexOf('\n');
          if (nlIdx === -1) return;
          const line = buffer.subarray(0, nlIdx).toString('utf8').trim();
          buffer = buffer.subarray(nlIdx + 1);
          if (!line) continue;
          const msg = JSON.parse(line);
          const reply = await handle(msg);
          if (reply) stdout.write(`${JSON.stringify(reply)}\n`);
        }
      }
    } finally {
      processing = false;
    }
  }

  stdin.on('data', (chunk) => {
    const bufChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
    buffer = Buffer.concat([buffer, bufChunk]);
    void processBuffer();
  });
}
