#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";

async function main(): Promise<void> {
  const { server, client } = createServer({ apiKey: process.env.PERCH_API_KEY });
  await server.connect(new StdioServerTransport());
  // stdout carries the MCP protocol; diagnostics go to stderr. Never print the key.
  console.error(`perch-mcp running on stdio (${client.hasKey() ? "API key configured" : "no API key: read-only + perch_register"})`);
}

main().catch((err) => {
  console.error("perch-mcp failed to start:", err instanceof Error ? err.message : err);
  process.exit(1);
});
