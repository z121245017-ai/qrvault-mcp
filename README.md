# qrvault-mcp

[![Glama MCP Server](https://glama.ai/mcp/servers/z121245017-ai/qrvault-mcp/badge)](https://glama.ai/mcp/servers/z121245017-ai/qrvault-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

> - **Live Browser Sandbox (Zero Install, Zero Upload)**: **[https://z121245017-ai.github.io/try/#qrvault](https://z121245017-ai.github.io/try/#qrvault)** · Full 6-tool workbench: **[https://z121245017-ai.github.io/try/](https://z121245017-ai.github.io/try/)** (`connect-src 'none'`).
> - **Open-Core Edition Split**: This MIT repo provides the full local CLI, `stdio` MCP server, and `@v1` GitHub Action; **QrVault Pro** adds batch CSV-to-SVG/300-DPI PNG archive export, A4 multi-label print sheets, and an air-gapped single-file HTML studio.
> - **Self-Serve Commercial Checkout**: Unlock **QrVault Pro (`$6.90`)** or the **8-in-1 Offline Developer Suite (`$29.00`)** via Base `USDC` / BSC `USDT` at **[https://z121245017-ai.github.io/try/](https://z121245017-ai.github.io/try/)**.

Zero-dependency **14-Day Ransom-QR Trap Detector**, **Quishing / Homoglyph URL Auditor**, **Pre-Press WCAG & Polarity Verifier**, and **Permanent ISO/IEC 18004 Vector SVG + 300-DPI A4 Print Sheet Compiler** exposed as a **Model Context Protocol (`MCP`) stdio server**, **CLI**, and **GitHub Action (`@v1`)**.

`qrvault-mcp` compiles static QR matrices directly from `GF(256)` Reed-Solomon math (`Versions 1–20`, `EC Levels L / M / Q / H`, all `8` masks) with zero external API calls:
- **14-Day Ransom Redirect & Shortener Detection**: Flags 60+ expiring dynamic-QR SaaS domains (`qrco.de`, `qr.codes`, `scanova.io`, `me-qr.com`, etc.) and opaque link shorteners (`bit.ly`, `tinyurl.com`) before menus, signage, or packaging go to print.
- **Homoglyph & Tracking Diet**: Catches `xn--` punycode lookalike domains and mixed-script Cyrillic/Greek confusables, and strips `utm_*`, `fbclid`, `gclid`, and `spm` clutter to shrink QR version density.
- **Pre-Press Contrast, Dark-Background Polarity & `EC Level H` Logo Budget**: Enforces `WCAG >= 4.5:1`, warns against inverted light-on-dark QR polarity (`L_bg <= L_fg`), and calculates Reed-Solomon codeword budgets for center monograms.
- **Permanent Vector SVG, 300-DPI Binary PNG & A4 Batch Print Sheets**: Compiles direct URLs, `WIFI:T:WPA;...`, `BEGIN:VCARD` 3.0, `mailto:`, `tel:`, and CSV sticker tables into permanent print-ready assets.

More offline privacy and DevSecOps tools: [https://z121245017-ai.github.io/](https://z121245017-ai.github.io/)

## MCP Tools

1. `audit_qr_url_and_prepress` — Audits a URL or QR payload for 60+ expiring dynamic-QR trap hosts, link shorteners, `xn--` homoglyphs, WCAG contrast, inverted dark-background polarity, and `EC Level H` center-logo Reed-Solomon budget.
2. `compile_permanent_qr_asset` — Compiles a direct URL, Wi-Fi WPA credential, vCard 3.0 contact, `mailto:`, `tel:`, or raw text into a permanent ISO/IEC 18004 vector `<svg>` and optional 300-DPI binary `.png`.
3. `compile_a4_batch_sticker_sheet` — Audits multi-row CSV sticker entries (`label,payload,sublabel`) and compiles a crop-marked `210 × 297 mm` (300-DPI) A4 vector `<svg>` label print sheet.
4. `clean_qr_tracking_url` — Strips 25+ tracking parameters (`utm_*`, `fbclid`, `gclid`, `spm`) and computes exact UTF-8 byte savings and ISO QR version reduction.

## MCP Configuration

```json
{
  "mcpServers": {
    "qrvault": {
      "command": "npx",
      "args": ["-y", "github:z121245017-ai/qrvault-mcp"]
    }
  }
}
```

## GitHub Action (`@v1`)

```yaml
- uses: z121245017-ai/qrvault-mcp@v1
  with:
    paths: 'docs/ marketing/ README.md'
    fail-on-ransom: 'true'
    fail-on-homoglyphs: 'true'
```

## License

MIT
