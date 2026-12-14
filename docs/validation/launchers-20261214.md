# Mac launcher checks, December 14, 2026

Tested the unreleased `@wisply/mcp@0.1.0` from
[`376d059`](https://github.com/fal3/wisply-mcp/commit/376d0592282132697e96e01245547434866d6478)
on Apple silicon with Node 22.22.0. The SHA-256 of the local npm tarball was
`f2e7477f6a818b1d10b638ae5a4ff46f8e03721059a7e891b4990e1f0cfe888c`.
All data and tokens were synthetic. The test used disposable profiles, a
loopback registry serving that tarball and a simulated Wisply app. External
network access and the Keychain CLI were blocked for the clients.

## Installed hosts

Each host started the rendered `npx -y --prefix / @wisply/mcp@0.1.0`
command. A test wrapper checked the arguments and provided the isolated npm
cache, registry and fixture credentials before executing the real npx.
The hosts performed discovery without calling a memo or recording tool.

| Client | Version | Observed result |
| --- | --- | --- |
| Codex CLI | 0.172.0 | App server returned all four read-only tools. |
| Claude Code | 2.1.334 | `mcp get wisply` reported a connection. |
| Gemini CLI | 0.71.1 | `mcp list` reported a connection after trusting the disposable project only. |
| Grok CLI | 1.0.13 | `mcp doctor` found a healthy server with four tools. |
| OpenCode | 1.19.6 and 2.5.1 | Both versions connected using the rendered entry. Version 2 also connected using `mcp.servers.wisply`. |
| GitHub Copilot CLI | 1.0.126 | An ACP session loaded the user configuration and discovered all four tools without a prompt. |
| Factory Droid | 1.33.0 | `mcp list` reported a connected stdio server with four tools. |
| Cline CLI | 3.0.76 | An interactive session loaded the shared MCP settings file and requested the four tools. |
| Cursor Agent CLI | 2026.12.10-bbb5732 | `mcp list-tools wisply` returned the names and arguments of all four tools. |
| Goose CLI | 1.63.0 | A synthetic turn triggered tool discovery. The local model stub received all four tool definitions. |

For the last six clients, the test wrapper counted MCP methods and checked
the tool names in the response. Its child used a clean environment with
the fixture's Node and npm paths. Authentication to a real model service
was unnecessary. Copilot and Cline used disposable local provider settings.
Goose used `GOOSE_SEARCH_PATHS` to locate the test wrapper. Its model endpoint
was a loopback stub, with network access limited to that fixture. The test
sent no requests to an external model.

Two checks needed more than a server listing. Copilot's `mcp list` showed
the entry before it had started the process. A session established the
connection. A fresh OpenCode 2 server initially reported no servers, then
reported Wisply connected. The test used a private server per profile and
checked the MCP handshake. The [OpenCode 2 format](https://opencode.ai/docs/mcp-servers/)
puts entries under `mcp.servers`. The [README](../../README.md#every-app)
includes both formats.

## Rendered commands

In a separate pass, each of the 20 [client entries](../../clients/mcp-clients.json)
was previewed with the pre-release renderer. The harness parsed and executed
the resulting command, then ran the unpacked development MCPB command.
All 21 sessions listed the four read tools and completed one synthetic memo
read each. No start or stop reached the fixture.

## What remains

Ten of the 20 entries connected through a real client. The other ten are
Claude Desktop, VS Code's native MCP configuration, Windsurf, Zed, JetBrains,
Warp, Roo Code, LM Studio, Kiro and Amp. Amp 0.0.1797278439-gee88e8 accepted
the configuration, but its doctor command required sign-in in the isolated
profile. It is excluded from the connection count.

CLI checks cover those clients and settings files. They cannot verify an
editor's import dialog, a desktop permission prompt or the Claude Desktop
installation flow. The [packaged VS Code extension](https://github.com/fal3/wisply-vscode/blob/main/docs/validation/packaged-quote-20261214.md)
starts a bundled connector. The native editor setup above uses npx and needs
a separate test. The public npm download and the manual Mac Keychain checks
in [SECURITY.md](../../SECURITY.md) also remain separate.
