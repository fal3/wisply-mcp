# MCP Registry ownership check

On December 14, 2026, the official MCP Registry authenticated the owner of
`wisply.ai` through [HTTP domain verification](https://modelcontextprotocol.io/registry/authentication).
The returned session granted the `publish` action on `ai.wisply/*`, which
covers the proposed `ai.wisply/local` entry in [server.json](../../server.json).

1. A direct HTTPS GET of the [public record](https://wisply.ai/.well-known/mcp-registry-auth)
   returned 200 and `text/plain` without a redirect. The 67 bytes matched
   the public key derived locally. The SHA-256 of the response body was
   `eedea0495d883d3fa3b73695f127c25c262a7e4f769ac099715e2478c21f4e01`.
2. The local signing tool signed a fresh UTC timestamp using Ed25519. The
   registry's `/v0/auth/http` endpoint accepted the proof. The tool checked
   the permission and discarded the session token.
3. The apex homepage and two neighboring paths kept their redirects. The
   installation guide still responded with 200.

This establishes control of the namespace on the test date. No server
version was registered and no npm package was published. Recheck the public
key, direct response and returned permission before publishing. A schema
validation alone cannot verify ownership.
