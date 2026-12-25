# npm publishing reference

Load this after `SKILL.md` when writing a manifest or a release workflow.

## Library manifest (ESM, TypeScript)

```json
{
  "name": "@scope/library",
  "version": "1.0.0",
  "description": "One sentence that says what it does",
  "license": "MIT",
  "type": "module",
  "sideEffects": false,
  "exports": {
    ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" },
    "./package.json": "./package.json"
  },
  "files": ["dist"],
  "engines": { "node": ">=22" },
  "repository": { "type": "git", "url": "git+https://github.com/owner/repo.git" },
  "publishConfig": { "access": "public" },
  "scripts": {
    "build": "tsc -p tsconfig.build.json",
    "prepack": "npm run build"
  }
}
```

A CLI adds `"bin": { "tool": "dist/cli.js" }` and needs no `exports`.

## Test the real tarball

```sh
npm pack --dry-run
npm pack
npx publint
npx --yes @arethetypeswrong/cli --pack .

mkdir /tmp/try && cd /tmp/try && npm init -y
npm install /path/to/scope-library-1.0.0.tgz
node --input-type=module -e "import * as lib from '@scope/library'; console.log(Object.keys(lib))"
```

## Release workflow with trusted publishing

```yaml
name: release

on:
  release:
    types: [published]

permissions:
  contents: read

jobs:
  publish:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    environment: npm            # require a reviewer in the repository settings
    permissions:
      contents: read
      id-token: write           # OIDC; no npm token is stored
    steps:
      - uses: actions/checkout@<sha>
        with:
          persist-credentials: false
      - uses: actions/setup-node@<sha>
        with:
          node-version: 24
          registry-url: https://registry.npmjs.org
          package-manager-cache: false   # never use a cache in a release build
      - run: npm ci
      - run: npm test
      - name: Check that the tag matches package.json
        env:
          TAG: ${{ github.event.release.tag_name }}
        run: test "$TAG" = "v$(node -p "require('./package.json').version")"
      - run: npm publish
```

On npmjs.com, open the package settings and add a trusted publisher with the owner, repository, and workflow file name (`release.yml`, not its path). If you name an environment there, it must match the workflow. After the first successful run, disallow token publishing and revoke old tokens.

## First release of a new package

Either publish once from a maintainer's machine with two-factor authentication and then add the trusted publisher, or stage it: `npm stage publish` works for new packages too and creates a public `0.0.0-stage` placeholder until a maintainer approves the version.

## Staged publishing

`npm stage publish` (npm 11.15 or later) uploads a version that is not installable until a maintainer approves it with two-factor authentication. Use it when CI should build the release but a person should let it out.

```sh
npm stage list
npm stage view <stage-id>
npm stage download <stage-id>
npm stage approve <stage-id>
```

A trusted publisher can always stage. Direct `npm publish` and dist-tag changes are separate permissions on its configuration.

## When something goes wrong

| Problem | Action |
| --- | --- |
| Broken release | Publish a fixed patch, then `npm deprecate pkg@1.2.3 "Use 1.2.4: fixes …"` |
| Prerelease became `latest` | `npm dist-tag add pkg@<stable> latest` |
| Secret in the tarball | Revoke the secret first, then publish a clean version and contact npm support |
| `ENEEDAUTH` in CI | Check `id-token: write`, npm and Node.js versions, and the exact workflow file name |
| `ERR_PACKAGE_PATH_NOT_EXPORTED` | Add the path to `exports`, or document the supported import |

## Sources

- [Trusted publishers](https://docs.npmjs.com/trusted-publishers)
- [Staged publishing](https://docs.npmjs.com/staged-publishing)
- [package.json](https://docs.npmjs.com/cli/configuring-npm/package-json)
- [Node.js packages and exports](https://nodejs.org/api/packages.html)
- [publint](https://publint.dev/)
- [Are the types wrong?](https://github.com/arethetypeswrong/arethetypeswrong.github.io)
