# Avalon

A mobile-first, local pass-and-play adaptation of Avalon for 5–10 players. Share one screen to deal hidden roles, choose quest teams, vote on proposals, play secret quest cards, and settle the final Merlin guess. No accounts or online multiplayer.

## Tech stack

- **React + TypeScript** for the interface and game rules
- **Vite + Node.js/npm** for local development, builds, and preview
- **CSS** for the responsive card and tabletop interfaces
- **PostgreSQL** for recent player names on the host machine. Hidden roles and votes are not saved to the database.

## Run locally

Install Node.js/npm and the PostgreSQL command-line tools (`initdb`, `pg_ctl`, `createdb`, `psql`), then run:

```sh
npm ci
npm start
```

Open [http://localhost:4173](http://localhost:4173) on the host computer. Use `npm run db:stop` to stop the local database.

Unofficial fan project. Not affiliated with the publisher of Avalon.
