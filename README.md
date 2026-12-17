# Pronto's Billion Row Challenge

Real-time telemetry pipeline that subscribes to a ZMQ `XPUB` stream, aggregates per-station metrics in memory with periodic SQLite checkpoints, and streams the Top 10 leaderboard to a React dashboard over SSE.

---

## Tools

- Node.js
- TypeScript
- Fastify
- ZeroMQ
- Zod
- SQLite
- React
- Vite
- Tailwind CSS
- Biome

---

## Getting Started

### Prerequisites

- Node.js `>= 26` and `npm`

### Setup & Running

1. Install dependencies:

   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

2. (Optional) Override defaults (`ZMQ_URL`, `PORT`, `DB_PATH`) via `backend/.env`:

   ```bash
   cp backend/.env.example backend/.env
   ```

3. Run backend and frontend in development mode:

   ```bash
   npm run dev
   ```

   - Frontend: `http://localhost:5173`
   - Backend: `http://localhost:3001`

4. Run tests and checks:

   ```bash
   npm test
   npm run typecheck
   npm run check
   npm run build
   ```

---

## API Endpoints

| Method | Path                | Description                                            |
| :----- | :------------------ | :----------------------------------------------------- |
| `GET`  | `/health`           | Process uptime and active SSE client count             |
| `GET`  | `/api/top?limit=10` | Current Top-N snapshot (`limit` between `1` and `100`) |
| `GET`  | `/api/stream`       | SSE stream pushing the Top 10 snapshot every `500ms`   |

---

## Complexity

Where `K` is the number of unique station names, `M` the frame byte length, `D <= K` the stations updated within a `1s` flush window, and `L = 10` the Top-N size:

| Operation                   | Time       | Space  | Notes                                                                 |
| :-------------------------- | :--------- | :----- | :-------------------------------------------------------------------- |
| Message parsing & ingestion | `O(M)`     | `O(K)` | Aggregates updated in place; raw messages are discarded after parsing |
| Top-10 leaderboard snapshot | `O(K * L)` | `O(L)` | Single linear pass keeping only top `L` candidates (no full sort)     |
| SQLite checkpoint (`1s`)    | `O(D)`     | `O(D)` | Only modified stations are flushed in a single WAL transaction        |
