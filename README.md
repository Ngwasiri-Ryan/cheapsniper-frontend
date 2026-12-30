# CheatSniper dashboard

The web app of CheatSniper, built on
[next-shadcn-dashboard-starter](https://github.com/Kiranism/next-shadcn-dashboard-starter) (MIT).
Sign-in and all data come from the CheatSniper API; the starter's Clerk, Sentry and demo pages
have been removed.

## Run

With the whole system, from `cheatsniper_backend` (both folders side by side):

    docker compose -f deploy/compose.yaml up -d --build --wait

then open <https://localhost:8443>. For development, with an API on port 8000:

    npm ci
    npm run dev

## Check

    npm run lint
    npm run typecheck
    npm test
    npm run build
    npm run e2e      # needs the running system

## Where things are

| Folder | Holds |
| --- | --- |
| `src/app` | routes; each page renders one screen from `features` |
| `src/features/<area>` | the screens and forms of one area |
| `src/components/ui`, `forms`, `data-table` | the starter's components: reuse these |
| `src/components/{page,list-table,form-sheet,row-actions,use-confirm}.tsx` | how a screen is put together |
| `src/lib/api.ts`, `queries.ts` | every call to the API |
| `src/i18n/en.json` | every visible string |
| `src/config/nav-config.ts` | the menu, by role |

A new screen: a route under `src/app/dashboard`, a component in `src/features`, wrapped in
`<Page roles={…}>`. A list uses `ListTable`; an add or edit form uses `useAppForm` inside a
`FormSheet`.
