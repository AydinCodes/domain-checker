# Domain Availability Checker

A free domain availability checker for .com and .ai domains using WHOIS lookups. No API keys required!

## Features

- ✅ **100% Free** - Uses WHOIS protocol, no API tokens needed
- 🔍 Checks both .com and .ai domains
- 📋 Reads domain names from JSON file
- 🎯 Perfect for bulk domain checking before purchasing on Cloudflare

## Setup

Install dependencies:

```bash
bun install
```

## Usage

1. Edit `domains.json` with your domain names:

```json
{
  "domains": [
    "example",
    "myapp",
    "coolstartup"
  ]
}
```

2. Run the checker:

```bash
bun run check
```

Or directly:

```bash
bun run index.ts
```

## How It Works

The tool uses WHOIS lookups to check domain availability:
- Queries WHOIS servers directly (no third-party APIs)
- Checks both .com and .ai TLDs for each domain name
- Provides a summary of available vs taken domains
- Includes 1-second delay between checks to avoid rate limiting

## Output

You'll see:
- Real-time status for each domain checked
- Summary of available domains
- Summary of taken domains
- Any errors encountered

## Notes

- **No API Keys Required** - This is completely free using WHOIS protocol
- WHOIS lookups can sometimes be slow or rate-limited
- Results are generally accurate but always verify on Cloudflare before purchasing
- The tool checks availability only; it doesn't register domains
