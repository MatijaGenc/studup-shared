# @studup/shared

Shared Zod validation, API contracts, enums, date helpers and upload limits for StudUp's backend, website and mobile app. Runtime and TypeScript entrypoints are `dist/index.js` and `dist/index.d.ts`.

## Development

Use Node.js 26 and Yarn 4.18.0, matching CI.

```sh
corepack enable
corepack prepare yarn@4.18.0 --activate
yarn install --immutable
yarn hooks:install
yarn check
```

`yarn check` runs types, read-only formatting, lint, license inventory, build, runtime/tooling tests and strict consumer-contract compilation. See [quality gates](QUALITY_GATES.md). Install hooks explicitly in every checkout; Yarn does not automatically run `prepare` during installation.

## Consumers

Applications pin this private Git dependency to a reviewed commit in their manifests and lockfiles. Keep that pin explicit; do not replace it with a floating main reference. Install a compatible Zod 4 peer in the consuming application; this package does not bundle a private Zod instance.

```ts
import { email, password, jobSearchRequestSchema, JobStatus } from '@studup/shared'

const parsedEmail = email.parse('student@example.test')
const search = jobSearchRequestSchema.safeParse({ page: 1, pageSize: 20 })
const status = JobStatus.ACTIVE
```

Use [src/index.ts](src/index.ts) for the authoritative export list. Validation and Croatian messages live in [src/validation.ts](src/validation.ts), HTTP schemas in [src/contracts.ts](src/contracts.ts), enums in [src/enums.ts](src/enums.ts), and time-zone-aware job date helpers in [src/time.ts](src/time.ts). Use `ComplaintStatus`; the legacy `ComplainStatus` alias remains for compatibility. Phone validation normalizes supported Croatian formats; hourly amounts enforce the defined precision/range. Do not duplicate those rules in each client.

## Distribution and changes

`dist/` is intentionally tracked because consumers install from Git and may not build the package. Source changes must update the committed runtime/declarations; `prepack` also builds before packaging. Keep generated dependency directories and machine-local install state ignored, while preserving the distributable `dist/` contract.

For exported runtime/type changes, run `yarn check`, review compatibility and test affected backend/web/mobile consumers against the changed package. Update their exact pins/lockfiles deliberately. A representative compile fixture does not establish every consumer behavior or authorize deployment. Keep release notes in [CHANGELOG.md](CHANGELOG.md).

## Documentation policy

Keep maintained contracts, usage and automated tests in Git. Planning lives only in the development workspace's `local-development-tasks.md`, outside all repositories. Do not publish task snapshots, credentials or personal data.

## Private document contract

The shared schemas/types for `GET /students/{studentId}/documents/{documentKind}/download` validate a UUID student, `cv|cert1|cert2`, an HTTPS URL without embedded credentials and a nullable positive expiry capped at 300 seconds. Preserve signed query strings. The backend supplies ownership/relationship authorization and short-lived managed URLs; a schema does not grant access or prove production storage configuration. External user-managed HTTPS references have different expiry semantics.

Individual completed-task reports and dated verification summaries are private workspace history, not maintained repository documentation.
