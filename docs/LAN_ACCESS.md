# LAN and hotspot access

By default Django's development server listens only on `127.0.0.1`, which is why
`localhost` works but a phone or another computer cannot connect. This guide
makes Learn Me reachable from every device on the same Wi-Fi network or phone
hotspot, with either Python or Docker.

## The three things that must line up

1. **The server must listen on all interfaces**, not only loopback.
2. **The port must be reachable** through the host firewall.
3. **Django must accept the host header** used by the other device.

The project now handles the Django host header automatically in development,
publishes the Docker port on all interfaces, and ships a `runserver_lan` command.
Only the firewall may still need a rule.

## Find this computer's LAN IP

Use the address on the same network as the phone (`192.168.x.x`, `10.x.x.x`, or
the hotspot's usual `192.168.43.x` range).

```bash
# Linux
hostname -I
ip -4 addr show | grep -oP '(?<=inet\s)\d+(\.\d+){3}'

# macOS (Wi-Fi)
ipconfig getifaddr en0

# Windows (PowerShell)
ipconfig | findstr /i "IPv4"
```

If several addresses appear, use the one belonging to the Wi-Fi or hotspot
interface, not Docker's `172.x` bridge or a virtual machine's `10.0.x` address.

## Python / `runserver`

Set the environment first (a `.env` file is loaded automatically by
`StoreApp/settings.py`):

```dotenv
DJANGO_SECRET_KEY=local-dev-secret
DJANGO_DEBUG=true
DJANGO_ALLOWED_HOSTS=*
DJANGO_LAN_ACCESS=true
```

Then run the LAN server:

```bash
python manage.py migrate
python manage.py runserver_lan
```

`runserver_lan` is equivalent to:

```bash
python manage.py runserver 0.0.0.0:8000
```

It binds to every interface instead of only `127.0.0.1`. To use another port:

```bash
python manage.py runserver_lan --port 8080
```

Open this on the other device:

```text
http://<this-computer-lan-ip>:8000/
```

Example: `http://192.168.1.25:8000/`.

### What `DJANGO_LAN_ACCESS` does

When it is `true`, `settings.py` detects this machine's IPv4 addresses and adds
them to `ALLOWED_HOSTS` and to `CSRF_TRUSTED_ORIGINS`. It also includes
`localhost`/`127.0.0.1` origins. This means you can keep a specific host list
instead of `*` and still reach the site by IP:

```dotenv
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
DJANGO_LAN_ACCESS=true
```

`DJANGO_ALLOWED_HOSTS=*` is simpler and common for a trusted local network. It
accepts any host header, so do not use it on a public server.

## Docker

`docker-compose.yml` already:

- publishes the port on every host interface: `0.0.0.0:8000:8000`;
- runs Gunicorn with `--bind 0.0.0.0:8000`;
- reads the allowed hosts from `.env`.

Put this in `.env`:

```dotenv
DJANGO_ALLOWED_HOSTS=*
DJANGO_CSRF_TRUSTED_ORIGINS=http://localhost:8000,http://127.0.0.1:8000
DJANGO_LAN_ACCESS=true
```

Then:

```bash
docker compose up --build -d
docker compose ps
```

`docker compose ps` should show the web service as healthy. Open
`http://<this-computer-lan-ip>:8000/` from the phone.

Test locally first:

```bash
curl -s http://localhost:8000/healthz/
curl -s http://192.168.1.25:8000/healthz/
```

Both should return `{"status": "ok", "database": "ok"}`.

If you use plain `docker run`, publish the port the same way:

```bash
docker run -d --name storeapp -p 0.0.0.0:8000:8000 --env-file .env storeapp
```

## Firewall

If the site works on the host but not from another device, allow the port.

### Ubuntu / Debian with UFW

```bash
sudo ufw allow 8000/tcp
sudo ufw status
```

### Fedora / RHEL with firewalld

```bash
sudo firewall-cmd --add-port=8000/tcp --permanent
sudo firewall-cmd --reload
```

### Windows

Allow Python (or Docker Desktop) on **Private** networks when Windows asks, or
create an inbound rule:

```powershell
New-NetFirewallRule -DisplayName "Learn Me 8000" -Direction Inbound `
  -Protocol TCP -LocalPort 8000 -Action Allow -Profile Private
```

### macOS

Allow incoming connections for Python or Docker when prompted, or check
**System Settings → Network → Firewall → Options**.

## Hotspot and router notes

- Both devices must be on the **same** network. A phone connected to mobile data
  while the laptop is on Wi-Fi cannot reach the laptop.
- Turn off **client/AP isolation** (also called "guest network isolation") on the
  router or hotspot. It blocks device-to-device traffic.
- Guest Wi-Fi networks often isolate clients even when normal Wi-Fi does not.
- Some corporate/university networks block inbound connections entirely. Use a
  phone hotspot or a home network instead.
- A VPN on either device can change routing. Disable it while testing.
- The hotspot IP often changes between sessions; check it again after
  reconnecting.

## Security

- Use `DJANGO_ALLOWED_HOSTS=*` and `DJANGO_LAN_ACCESS=true` only on a trusted
  local network.
- For a public deployment, use the exact domain (`learnme.prod.page`), set
  `DJANGO_LAN_ACCESS=false`, and serve over HTTPS with
  `DJANGO_USE_HTTPS=true` plus `DJANGO_CSRF_TRUSTED_ORIGINS=https://...`.
- The site is served over plain HTTP on the LAN. Do not enter real secrets or
  production passwords while testing over an untrusted network.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `localhost` works, phone says "connection refused" | Server bound to `127.0.0.1` | Use `python manage.py runserver_lan` or `runserver 0.0.0.0:8000`; for Docker check `docker compose ps` and the `0.0.0.0:8000:8000` mapping |
| `DisallowedHost` / HTTP 400 | The IP is missing from `ALLOWED_HOSTS` | Set `DJANGO_ALLOWED_HOSTS=*` or add the IP; keep `DJANGO_LAN_ACCESS=true` |
| HTTP 403 on login or forms ("CSRF verification failed") | Origin not trusted, or HTTPS redirect | Add `http://<ip>:8000` to `DJANGO_CSRF_TRUSTED_ORIGINS`; keep `DJANGO_USE_HTTPS=false` on the LAN; use `http://`, not `https://` |
| Page loads but CSS/JS is missing | Debug static serving is off and `staticfiles/` was not collected | Set `DJANGO_DEBUG=true` for local use, or run `python manage.py collectstatic --noinput` |
| Login redirects back to the login page | Cookies/HTTPS settings mismatch | Keep `DJANGO_USE_HTTPS=false` on HTTP; clear the browser cookies for the IP |
| `port is already allocated` | Another process or container uses 8000 | Stop it, or change the mapping and port: `python manage.py runserver_lan --port 8080`, or `"0.0.0.0:8080:8000"` in Compose |
| Works from the host, not from a phone | Firewall or AP isolation | Open port 8000; disable client isolation; try a phone hotspot |
| Works for a while, then stops | Host IP changed after reconnecting | Re-check `hostname -I` and open the new address |
| Container restarts in a loop | Missing `DJANGO_SECRET_KEY`, `POSTGRES_PASSWORD`, or database unavailable | `docker compose logs web`; check `.env` and `docker compose ps` |

## Verify from another device

1. On the host, start the site (Docker or `runserver_lan`).
2. On the host, open `http://<host-ip>:8000/healthz/`.
3. On the phone, connect to the same Wi-Fi/hotspot and open the same URL.
4. If step 2 works and step 3 fails, the problem is the firewall or network
   isolation, not Django.
