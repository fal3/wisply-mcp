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

## Rendered commands

In a separate pass, each of the 20 [client entries](../../clients/mcp-clients.json)
was previewed with the pre-release renderer. The harness parsed and executed
the resulting command, then ran the unpacked development MCPB command.
All 21 sessions listed the four read tools and completed one synthetic memo
read each. No start or stop reached the fixture.

The remaining 16 native hosts still need their own launch checks. Command
execution cannot establish how each application imports its configuration,
handles credentials or displays permission prompts. The MCPB check also
leaves the Claude Desktop installation flow open. The public npm download
and the manual Mac Keychain checks in [SECURITY.md](../../SECURITY.md)
are separate.
