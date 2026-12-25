---
name: mcp-server
description: Build, secure, test, and migrate Model Context Protocol (MCP) servers with the TypeScript SDK v2, including tool design, input and output schemas, stdio and Streamable HTTP serving, OAuth, errors, and user confirmation. Use when creating or reviewing an MCP server, exposing an API or database to AI agents as tools, fixing a server that does not connect or whose tools are misused, or upgrading from @modelcontextprotocol/sdk v1.
license: MIT
compatibility: Examples use the TypeScript SDK v2 (@modelcontextprotocol/server) and the 2026-07-28 protocol revision.
metadata:
  author: hexjasur
  version: "1.0.0"
  last_reviewed: "2026-12-25"
---

# MCP Server

The model reads your tool names, descriptions, and errors, and nothing else. Design them like a user interface, and secure the server like a public API.

## Procedure

```text
- [ ] 1. List the user tasks; design few tools that complete them
- [ ] 2. Check the SDK generation: v2 packages or v1 (@modelcontextprotocol/sdk)
- [ ] 3. Write strict schemas and descriptions that say when to use each tool
- [ ] 4. Return compact results, and errors that explain how to recover
- [ ] 5. Choose stdio (local) or Streamable HTTP (remote)
- [ ] 6. Add authorization, input limits, and confirmation for risky actions
- [ ] 7. Test through a real client, then in the MCP Inspector
```

1. Start from what users ask for, not from your endpoints. One `schedule_meeting` tool is better than `list_users`, `list_slots`, and `create_event`. Fewer and clearer tools are chosen correctly more often.
2. New servers use `@modelcontextprotocol/server`. The v1 package `@modelcontextprotocol/sdk` still gets fixes but has a different API. Do not mix imports from both.
3. Use `registerTool` with a schema whose fields have `.describe()`, enums, and bounds. The description states what the tool does, when to use it, and what it returns. Add `outputSchema` when a program reads the result.
4. Return only what the next step needs. Paginate, cap the size, and say when output is truncated. For a failure the model can fix, return `isError: true` with the reason and valid alternatives.
5. Use `serveStdio(factory)` for a server the client launches, and `createMcpHandler(factory)` for HTTP. Both take a factory, so create pools and caches once outside it.
6. Validate the caller and every argument on the server. Ask for confirmation before destructive or costly actions.
7. Connect a real `Client` in tests, then run `npx @modelcontextprotocol/inspector <command>` and try prompts in the client your users have.

## Guardrails

- Never write to stdout in a stdio server. It carries the protocol, so one `console.log` breaks the connection. Log with `console.error`.
- Never expose a generic "run SQL", "run shell", or "fetch any URL" tool. Offer narrow operations with allowlists.
- Never pass the client's access token on to another API. Verify that the token was issued for this server, and use separate credentials upstream.
- Never serve local HTTP without checking the `Host` and `Origin` headers. DNS rebinding lets a web page reach a server on localhost.
- Never trust tool annotations or user confirmations as access control. Enforce permissions in the handler.
- Never put secrets in tool results, descriptions, or errors. They enter the model's context.
- Treat text fetched from outside as data that may contain prompt injection. Label its source, and never turn it into instructions.

## Gotchas

- An exception thrown in a tool handler becomes an `isError` result with its message, so internal details can leak. Write the messages on purpose.
- The HTTP factory runs once per request. State kept on the server instance is gone on the next call.
- `createMcpHandler` verifies neither tokens nor `Host` and `Origin`. The Express, Hono, and Fastify app helpers add the header checks on localhost; you add authorization.
- To ask the user something in the middle of a call, return `inputRequired(...)`. The handler then runs again from the top, so do nothing irreversible before the answer arrives.
- `sampling`, `roots`, and `logging` are deprecated as of the 2026-07-28 revision. Do not design new servers around them.
- v2 serves older clients from the same factory by default. Test one legacy client before you turn that off.
- Every tool definition costs context in every session. Twenty verbose tools make all of them work worse.
- A server that works in a terminal can fail in a desktop client, which starts it with a different `PATH` and working directory. Use absolute paths and explicit environment variables.

## Report format

List each tool with its purpose, side effects, and permission. State the SDK version, transport, how callers are authorized, which actions need confirmation, and which clients and failure cases were tested.

Read `references/mcp-reference.md` for a complete stdio server, HTTP serving, authorization, confirmation, a test, the v1 upgrade, and sources.
