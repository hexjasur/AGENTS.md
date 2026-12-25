# MCP server reference

Load this after `SKILL.md` when writing server code. The examples use the TypeScript SDK v2; check the installed version's documentation.

## Stdio server

```sh
npm install @modelcontextprotocol/server zod
```

```ts
#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import { searchOrders } from './orders.js';

export function createServer() {
  const server = new McpServer({ name: 'orders', version: '1.0.0' });

  server.registerTool(
    'search_orders',
    {
      title: 'Search orders',
      description:
        'Find orders by customer email or status. Use it before refund_order to get the order id. Returns at most 20 orders, newest first.',
      inputSchema: z.object({
        email: z.string().email().optional().describe('Exact customer email'),
        status: z.enum(['pending', 'paid', 'cancelled']).optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ email, status }) => {
      if (!email && !status) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Pass email, status, or both. Example: {"status":"pending"}' }],
        };
      }
      const orders = await searchOrders({ email, status, limit: 20 });
      return { content: [{ type: 'text', text: JSON.stringify(orders) }] };
    },
  );

  return server;
}

serveStdio(createServer);
console.error('orders server is ready'); // stderr only: stdout is the protocol
```

Keep `createServer` in its own module in a real project, so that tests can import it without starting the transport.

## Structured output

```ts
server.registerTool(
  'get_order',
  {
    description: 'Get one order by id.',
    inputSchema: z.object({ id: z.string() }),
    outputSchema: z.object({ id: z.string(), totalCents: z.number().int() }),
  },
  async ({ id }) => {
    const order = await findOrder(id);
    if (!order) return { isError: true, content: [{ type: 'text', text: `No order "${id}". Use search_orders to find ids.` }] };
    const result = { id: order.id, totalCents: order.totalCents };
    return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result };
  },
);
```

The SDK checks `structuredContent` against `outputSchema` before sending it.

## Local HTTP on Node.js

```ts
import { createServer as createHttpServer } from 'node:http';
import { localhostHostValidation, localhostOriginValidation, toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createServer } from './server.js';

const handler = toNodeHandler(createMcpHandler(createServer));
const validHost = localhostHostValidation();
const validOrigin = localhostOriginValidation();

createHttpServer((req, res) => {
  if (!validHost(req, res) || !validOrigin(req, res)) return; // the guards already answered 403
  void handler(req, res);
}).listen(3000, '127.0.0.1');
```

On Cloudflare Workers, Deno, or Bun, `export default createMcpHandler(createServer)` is the whole mount.

## Remote server with authorization

```ts
import {
  createMcpExpressApp,
  getOAuthProtectedResourceMetadataUrl,
  requireBearerAuth,
} from '@modelcontextprotocol/express';

const url = new URL('https://api.example.com/mcp');
const auth = requireBearerAuth({
  verifier: { verifyAccessToken }, // check signature, issuer, expiry, and audience
  requiredScopes: ['mcp'],
  resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(url),
  expectedResource: url,
});

const app = createMcpExpressApp({ host: '0.0.0.0', allowedHosts: ['api.example.com'] });
app.all('/mcp', auth, (req, res) => void handler(req, res, req.body));
```

The server is an OAuth resource server: it verifies tokens and never issues them. Use an identity provider for that. Also publish the protected resource metadata, as the SDK's authorization guide shows. Handlers read the caller from `ctx.http.authInfo`; check scopes and ownership there.

## Confirm a risky action

```ts
import { acceptedContent, inputRequired } from '@modelcontextprotocol/server';

const confirmation = z.object({ confirm: z.boolean().meta({ title: 'Refund this order' }) });

server.registerTool(
  'refund_order',
  { description: 'Refund a paid order in full.', inputSchema: z.object({ id: z.string() }), annotations: { destructiveHint: true } },
  async ({ id }, ctx) => {
    const answer = acceptedContent(ctx.mcpReq.inputResponses, 'confirm', confirmation);
    if (answer?.confirm !== true) {
      return inputRequired({
        inputRequests: { confirm: inputRequired.elicit({ message: `Refund order ${id}?`, requestedSchema: confirmation }) },
      });
    }
    await refund(id, { idempotencyKey: `refund-${id}` });
    return { content: [{ type: 'text', text: `Refunded ${id}.` }] };
  },
);
```

A declined answer looks like a missing one here, so the tool asks again. Use `inputResponse(...)` when you need to stop after a refusal. If the client did not declare elicitation support, the SDK rejects the call, so the refund does not run.

## Test in process

```ts
import assert from 'node:assert/strict';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createServer } from './server.js';

const handler = createMcpHandler(createServer);
const client = new Client({ name: 'test', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
await client.connect(new StreamableHTTPClientTransport(new URL('http://test.local/mcp'), {
  fetch: (url, init) => handler.fetch(new Request(url, init)),
}));

const result = await client.callTool({ name: 'search_orders', arguments: {} });
assert.equal(result.isError, true);

await client.close();
await handler.close();
```

Also test invalid arguments, an unauthorized caller, another user's record, an oversized result, and an upstream timeout. Spawn the built file with `StdioClientTransport` once, to catch stray output on stdout.

## Upgrade from v1

1. Commit, then run `npx @modelcontextprotocol/codemod@latest v1-to-v2 .` and review the diff.
2. Replace `server.tool()` with `registerTool`, and raw shapes with full schemas (`z.object({...})`).
3. Replace `McpError` and `ErrorCode` with `ProtocolError` and `ProtocolErrorCode`.
4. Move stdio wiring to `serveStdio` and HTTP wiring to `createMcpHandler`.
5. Replace calls that ask the client for input during a request with `inputRequired`.
6. Run the tests against one current and one legacy client.

## Sources

- [TypeScript SDK v2 documentation](https://ts.sdk.modelcontextprotocol.io/v2/)
- [Upgrade to v2](https://ts.sdk.modelcontextprotocol.io/v2/migration/upgrade-to-v2)
- [MCP specification, 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28)
- [Security best practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)
- [MCP Inspector](https://github.com/modelcontextprotocol/inspector)
