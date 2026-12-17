# vnstat-graph

A small dashboard for one vnStat interface. See average speeds in Mbps from
5-minute to yearly views, hover for byte totals, or check your all-time usage.

## Run with Docker Compose

With `vnstatd` already tracking traffic on the host, run:

```sh
VNSTAT_INTERFACE=enp0s31f6 docker compose up --build
```

Swap `enp0s31f6` for your interface and open <http://127.0.0.1:8160>. The
container needs read access to your vnStat 2.x database.

Data updates every five minutes. Reload the page to see the latest numbers.

## Development

To work on the frontend without Docker, save a vnStat export and start the dev server:

```sh
vnstat -i enp0s31f6 --json > app/traffic.json
cd frontend
npm run dev
```

Open <http://127.0.0.1:5173>. You’ll need Python 3.

## License

[GPL-3.0-or-later](LICENSES/GPL-3.0-or-later.txt)
