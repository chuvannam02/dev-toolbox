#!/usr/bin/env bash
set -euo pipefail

package=${1:?Usage: verify-deb.sh /path/to/package.deb}
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
dpkg-deb --info "$package"
dpkg-deb --extract "$package" "$root"

resources="$root/usr/lib/dev-toolbox"
app="$root/usr/bin/dev-toolbox"
python="$resources/python-dist/bin/python3"
nginx="$resources/binaries/nginx-linux/nginx"

for executable in "$app" "$python" "$nginx"; do
    test -x "$executable"
    file "$executable"
    dependencies=$(ldd "$executable")
    if [[ "$dependencies" == *"not found"* ]]; then
        printf '%s\n' "$dependencies"
        exit 1
    fi
done

# Run from the extracted package, away from the build-time Python prefix.
"$python" - "$resources/python/notebook_sidecar.py" <<'PY'
import asyncio
import importlib.util
import sys
import pg8000, pymysql, oracledb, websockets, ipykernel

spec = importlib.util.spec_from_file_location("notebook_sidecar", sys.argv[1])
sidecar = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sidecar)

async def verify():
    session = sidecar.KernelSession(sys.executable)
    messages = []
    async def send(cell_id, kind, text, **kwargs):
        messages.append((kind, text, kwargs))
    try:
        await asyncio.wait_for(session.start(), timeout=60)
        await asyncio.wait_for(
            session.execute("print('linux-notebook-ok')", "smoke", send),
            timeout=30,
        )
        assert any("linux-notebook-ok" in text for _, text, _ in messages), messages
        assert any(meta.get("done") and meta.get("ok") for _, _, meta in messages), messages
        print("Bundled Notebook: OK")
    finally:
        if session.client:
            session.client.stop_channels()
        if session.km:
            await session.km.shutdown_kernel(now=True)

asyncio.run(verify())
PY

runtime="$root/nginx-runtime"
cp -a "$resources/binaries/nginx-linux" "$runtime"
mkdir -p "$runtime/logs" "$runtime/temp"
"$runtime/nginx" -t -p "$runtime/" -c "$runtime/conf/nginx.conf"
echo 'Linux package checks: OK'
