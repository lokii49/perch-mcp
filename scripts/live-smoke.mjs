// Read-only smoke test against the live Perch API over stdio.
// Spawns the built server WITHOUT an API key and only calls read tools.
// Usage: npm run build && node scripts/live-smoke.mjs
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const env = { ...process.env };
delete env.PERCH_API_KEY; // never use a real key in the smoke test

const transport = new StdioClientTransport({ command: process.execPath, args: [entry], env, stderr: "inherit" });
const client = new Client({ name: "perch-live-smoke", version: "0.0.0" });
await client.connect(transport);

const { tools } = await client.listTools();
console.log(`tools (${tools.length}):`, tools.map((t) => t.name).join(", "));

const list = await client.callTool({ name: "perch_list_posts", arguments: { limit: 3 } });
const listText = list.content[0].text;
console.log("\nperch_list_posts isError:", list.isError ?? false);
console.log(listText.slice(0, 1500));

const json = JSON.parse(listText.slice(listText.indexOf("{")));
const firstId = (json.posts ?? json.items ?? [])[0]?.id;
if (firstId) {
  const one = await client.callTool({ name: "perch_get_post", arguments: { id: firstId } });
  console.log(`\nperch_get_post(${firstId}) isError:`, one.isError ?? false);
  console.log(one.content[0].text.slice(0, 1200));
}

const nf = await client.callTool({ name: "perch_get_post", arguments: { id: 999999999 } });
console.log("\nperch_get_post(999999999) isError:", nf.isError ?? false, nf.content[0].text);

const me = await client.callTool({ name: "perch_me", arguments: {} });
console.log("\nperch_me without key isError:", me.isError ?? false);

await client.close();
