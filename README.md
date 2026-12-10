# Drinks & Water Manufacturing frontend

Standalone frontend for the Yenkasa Business Suite industry package. This repository contains the industry UI only; it does not duplicate the Business Suite shell, launcher, registry, updater, or database configuration.

- Industry ID: `BEVERAGE_WATER_MANUFACTURING`
- Package name: `drinks-manufacturing`
- Display name: `Drinks & Water Manufacturing`

## Local preview

```sh
npm install
npm run dev
```

The initial route is Business Profile & Branding (`#/setup/profile`). Setup and operations pages use clearly identified in-memory mock services. Changes reset on reload and do not call a backend.

## Build

```sh
npm run build
npm run preview
```

The Vite build writes a static app to `dist/` and uses relative asset paths so it can later be wrapped by the Business Suite industry package process. Launcher registration, release signing, backend services, authentication, storage and synchronization are not included in this repository phase.

## Structure

- `src/domain/` — typed domain records, route types and industry identity.
- `src/services/` — replaceable service contract and in-memory preview implementation.
- `src/data/` — centralized sample records and business profile seed.
- `src/components/` — shared shell, controls, loading/error/empty states.
- `src/pages/setup/` and `src/pages/operations/` — industry screens, separated by workflow.
- `src/styles.css` — shared light/dark themes, responsive layouts and industry styling.
- `docs/REFERENCE-COVERAGE.md` — reference file inventory, coverage and flow.

See the coverage document for implemented interfaces and reference-by-reference mapping.
