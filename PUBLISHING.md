# Publishing perch-mcp

Nothing has been published yet. Everything below is for the owner to run, in order.
Run all commands from this directory (`perch-mcp/`).

## 0. GitHub owner: done

All files use `lokii49` (`io.github.lokii49/perch-mcp`). `mcpName` in `package.json` and `name` in `server.json` must stay identical.

## 1. Put the source on GitHub

Create an empty public repo `github.com/lokii49/perch-mcp`, then:

```bash
git init && git add . && git commit -m "perch-mcp 0.1.0"
git branch -M main
git remote add origin https://github.com/lokii49/perch-mcp.git
git push -u origin main
```

(`.gitignore` already excludes `node_modules/` and `dist/`.)

## 2. Publish to npm

The name `perch-mcp` was free on npm when this was prepared (`npm view perch-mcp` returned 404).
Check again right before publishing. If it is taken, use a scoped name such as `@<your-npm-user>/perch-mcp`
or `perch-mcp-server`, and update `name` in `package.json`, `packages[0].identifier` in `server.json`,
the `npx` commands in `README.md` and the args in `smithery.yaml`.

```bash
npm view perch-mcp            # expect E404
npm login
npm install
npm test                      # builds and runs the mocked unit tests
npm pack --dry-run            # check: dist/, README.md, LICENSE, package.json only
npm publish --access public   # prepublishOnly runs the tests again
```

Check: `npx -y perch-mcp` starts and prints `perch-mcp running on stdio` to stderr (Ctrl+C to stop).

## 3. Publish to the official MCP Registry

Install the publisher CLI (macOS/Linux):

```bash
brew install mcp-publisher
# or:
curl -L "https://github.com/modelcontextprotocol/registry/releases/latest/download/mcp-publisher_$(uname -s | tr '[:upper:]' '[:lower:]')_$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/').tar.gz" | tar xz mcp-publisher
```

Then:

```bash
mcp-publisher login github    # device-code login in the browser
mcp-publisher publish         # reads ./server.json
```

Verify:

```bash
curl "https://registry.modelcontextprotocol.io/v0/servers?search=perch-mcp"
```

For later releases: bump `version` in `package.json`, in `server.json` (top level and `packages[0].version`),
and in `src/client.ts` (`VERSION`); `npm publish`, then `mcp-publisher publish`.

## 4. Smithery

1. Sign in at <https://smithery.ai> with GitHub.
2. Choose **Add server / Publish** and pick the `perch-mcp` GitHub repo. Smithery reads `smithery.yaml`
   (stdio, runs `npx -y perch-mcp`, optional `perchApiKey` setting).
3. Check the listing's tool list shows the 19 `perch_*` tools.

## 5. Glama

1. Sign in at <https://glama.ai/mcp/servers> with GitHub and use **Add Server**, giving the GitHub repo URL.
2. `glama.json` in the repo root names you as maintainer so you can claim and edit the listing.
3. Glama builds the server and checks it starts; the listing also picks up entries from the official registry.

## Before each release

```bash
npm test
node scripts/live-smoke.mjs   # read-only calls to the live API; never uses a key
```
