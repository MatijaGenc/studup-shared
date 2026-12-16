# StudUp Shared

Private TypeScript package of cross-application StudUp contracts, enums, time
helpers, constants, and Zod validation schemas. The frontend, backend, and mobile
repositories consume it through a pinned GitHub commit.

## Related repositories

- [Frontend](https://github.com/MatijaGenc/student-employer-frontend) — browser SPA/PWA
- [Backend](https://github.com/MatijaGenc/student-employer-backend) — REST API and database
- [Mobile](https://github.com/MatijaGenc/student-employer-mobile) — Expo/React Native client
- [Infrastructure](https://github.com/MatijaGenc/studup-infrastructure) — AWS and Terraform configuration

## Architecture and distribution

The package is `private: true` and is not published to an npm registry. Consumers
declare a dependency such as:

```json
"@studup/shared": "github:MatijaGenc/studup-shared#<commit-sha>"
```

`package.json` points `main` and `types` at `dist/`, and the generated `dist/`
output is committed. Git consumers receive a packed package. The `prepack`
script builds with `tsc`; `prepare` also builds and installs repository hooks
when invoked. Hook installation is limited to this package's own Git checkout.

Updates are Git-commit updates, not npm version updates. For exported contract
or runtime changes, commit the generated output, then update the Git pin and
lockfile in affected consumer repositories. Documentation-only changes do not
require consumer pin updates.

## Prerequisites

- Node.js 26 in CI; `package.json` does not declare an `engines` field
- Yarn 4.18.0 through Corepack
- `zod` ^4.0.0 available in consuming applications as a peer dependency
- Read access to `MatijaGenc/studup-shared` from every developer machine and CI
  runner that installs the package

The package has no service, server, or local port.

## Install and build

Use Yarn 4.18.0 and the committed `yarn.lock` for project dependency installs.
An npm lockfile is not maintained; `npm install` and `npm ci` are not supported
project install paths. npm is still used for Corepack bootstrap when needed and
the existing `prepack` build command.

Use Corepack for the pinned Yarn version. If `corepack` is not available,
install it first with `npm install --global corepack`, as CI does.

```bash
corepack enable
corepack prepare yarn@4.18.0 --activate
yarn install --immutable
yarn build
```

Run `yarn build` explicitly after installing dependencies and after source
changes; a project install does not replace this build step. Keep `dist/`
committed; CI moves it aside, rebuilds, and fails when the committed output
differs.

If your environment cannot fetch the private Git dependency, configure existing
Git credentials or a platform-provided token outside the repository. Do not
commit a token or place one in a tracked environment file.

## Development

```bash
yarn build           # Compile TypeScript to dist/
yarn typecheck       # Type check without emitting
yarn lint            # Biome checks
yarn hooks:install   # Install repository hooks
```

Sources live in `src/` and consumer type fixtures in `tests/`. Update the
fixtures when adding or changing exported contract types.

## Tests and full checks

```bash
yarn test              # Node test suite; fails on an empty or all-skipped suite
yarn test:consumers    # Type-check a consumer fixture against the package
yarn test:gates        # Repository quality gate tests
yarn test:quality      # yarn test plus yarn test:gates
yarn check             # Repository check script
yarn typecheck
yarn lint
yarn format:check
yarn licenses:check
```

## Build and release boundary

There is no deployment or publication workflow. Consumers install a Git commit,
not a registry release. Publishing to npm is not part of this repository's
workflow.

To release a contract or runtime change to consumers:

1. Update source and tests.
2. Run the local checks.
3. Rebuild and commit `dist/`.
4. Commit the package change.
5. Update the Git commit pin and lockfile in each consumer.
6. Run each consumer's full quality checks and affected API, browser, or native
   journeys before merging its update.

## Contributing

Keep changes focused, add tests for changed behavior, and update this README when
setup or commands change. Run the full repository checks above and require green
CI before merging a pull request. Keep credentials, local task lists and handoff
notes out of commits.

## Troubleshooting

- **Git dependency cannot be fetched**: confirm the current user has read access
  to the private repository through existing Git credentials or a
  platform-provided token.
- **Consumers see stale types**: rebuild and commit `dist/`, then update the
  consumer lockfile and Git pin.
- **CI reports committed output differs**: run `yarn build` locally and commit
  the regenerated `dist/` files.
- **Duplicate or incompatible Zod types**: ensure the consumer resolves a single
  compatible `zod` ^4 installation for the peer dependency.
- **Consumer fixture fails**: update `tests/` fixtures when exported types
  change, then rerun `yarn test:consumers`.
