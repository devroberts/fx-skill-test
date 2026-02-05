# FX Skill Test

andiron-cursor :white_check_mark:

EUR→USD rate summary service using the Frankfurter API.

## Setup

```bash
npm install
npm start
```

Runs on `http://localhost:8001`

## Endpoints

| Endpoint                                       | Description           |
| ---------------------------------------------- | --------------------- |
| `GET /health`                                  | Service status        |
| `GET /summary?start=YYYY-MM-DD&end=YYYY-MM-DD` | Rate summary (totals) |
| `GET /summary?start=...&end=...&breakdown=day` | Rate summary (daily)  |
| `GET /pineapple`                               | 🍍                    |

## Example

```bash
curl "http://localhost:8001/summary?start=2025-07-01&end=2025-07-03&breakdown=day"
```

## Features

- Retry (3x with backoff)
- Cache (60s)
- Fallback to `data/sample_fx.json`
- Division-by-zero guarded
- **Fallback**: If API fails, falls back to `data/sample_fx.json`

## Division by Zero

If the previous rate is 0 or missing, `pct_change` returns `null` instead of erroring.

## Data Source

- API: [Frankfurter](https://api.frankfurter.dev/)
- Fallback:
