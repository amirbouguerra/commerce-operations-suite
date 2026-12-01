# Contributing to Commerce Operations Suite

## Development setup

1. Install Node.js 18 or newer and MySQL 8.
2. Run `npm install` in the repository root and `npm install` in `backend/`.
3. Copy `.env.example` to `.env.local` and `backend/.env.example` to `backend/.env`.
4. Configure a development database and apply the SQL migrations required for your feature.
5. Run `npm run dev:all` and `npm run dev` from `backend/`.

## Pull requests

- Keep changes focused and describe the problem, solution, and testing.
- Run `npm run build` before submitting frontend changes.
- Never commit credentials, database dumps, customer data, uploaded media, or local environment files.
- Add or update tests and documentation for behavior changes.
- Do not use mock or dummy data to fabricate usage, downloads, reviews, contributors, or ecosystem impact.
