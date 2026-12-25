---
name: npm-package-publishing
description: Prepare, check, and publish npm packages and command-line tools with correct exports, types, and package contents, semantic versioning, trusted publishing (OIDC), provenance, and staged releases. Use when creating a library or CLI for npm, setting up a release workflow, fixing "module not found", missing types, or publish authentication errors, or replacing long-lived npm tokens.
license: MIT
metadata:
  author: hexjasur
  version: "1.0.0"
  last_reviewed: "2026-12-25"
---

# npm Package Publishing

A published version is permanent, and strangers run it with their credentials nearby. Test the tarball that users install, and publish from CI without a stored token.

## Procedure

```text
- [ ] 1. Define the public surface: exports, bin, engines, files
- [ ] 2. Build, then inspect the tarball
- [ ] 3. Install the tarball in an empty project and use it
- [ ] 4. Choose the version by its effect on users; write the changelog
- [ ] 5. Publish from CI with trusted publishing
- [ ] 6. Verify the registry page and a clean install
```

1. List every supported entry point in `exports`; anything else becomes private. Use a `files` allowlist, set `engines` to versions you test, and keep `repository.url` exact, because provenance checks it.
2. Run `npm pack --dry-run` and read the file list. Look for secrets, tests, source maps, and large assets, and for missing build output.
3. Run `npm pack`, then install the `.tgz` in a temporary directory. Import every entry point from ESM and CommonJS if you support both, compile a TypeScript file against the types, and run each `bin`. Check with `publint` and `@arethetypeswrong/cli`.
4. Breaking change: major. New feature: minor. Fix: patch. Dropping a Node.js version, narrowing a type, or removing an undocumented but reachable file can also break users.
5. Configure a trusted publisher on npmjs.com for the repository and the exact workflow file. Give only the publish job `id-token: write`. A template is in `references/publishing-reference.md`.
6. Check the version, `latest` tag, provenance badge, and README on npm. Then run `npx <package>@<version>` or a clean install.

## Guardrails

- Never publish without explicit instruction from the developer, and never to test something. Use `npm pack` for that.
- Never store a long-lived npm token in CI when trusted publishing is available.
- Never reuse a version number. The registry refuses it, even after an unpublish.
- Never fix a bad release by unpublishing it. Publish a patch, and use `npm deprecate` on the broken version.
- Never run release builds from a pull request, or with a cache that untrusted branches can write to.
- Never add a `postinstall` script unless the package cannot work without it. Many users block them.
- Do not add runtime dependencies that a few lines of code can replace. Every user installs and audits them.

## Gotchas

- In `exports`, conditions match in order: put `types` first and `default` last.
- Adding `exports` to an existing package is a breaking change, because deep imports stop working.
- A scoped package is private by default. Set `"publishConfig": { "access": "public" }`.
- A `bin` file needs `#!/usr/bin/env node` as its first line, with LF line endings.
- `.gitignore` decides what is published when neither `files` nor `.npmignore` exists, so build output can go missing.
- Trusted publishing needs npm 11.5.1 and Node.js 22.14 or later. Its fields are case-sensitive, and a wrong workflow file name fails with `ENEEDAUTH`.
- Trusted publishing adds provenance by itself, but only for public repositories.
- A prerelease published without `--tag next` becomes `latest` for everyone.
- `npm publish` from a dirty checkout ships uncommitted files. CI avoids this.
- Current Node.js versions can `require()` most ES modules, so a new library can be ESM-only. Shipping both formats risks two copies of the same state.

## Report format

State the package surface, the version and why, the tarball file count and size, how it was tested after installation, and how it is published. List anything that could break existing users.

Read `references/publishing-reference.md` for manifests, a release workflow, staged publishing, first-release steps, and sources.
