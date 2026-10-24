set -eu
if [ "$(uname -s)" != Linux ]; then
    echo 'Port Inspector currently supports Linux SSH servers.' >&2
    exit 1
fi
if ! command -v ss >/dev/null 2>&1; then
    echo 'Missing ss. Install iproute2 (Debian/Ubuntu) or iproute (RHEL/Fedora).' >&2
    exit 1
fi
LC_ALL=C ss -H -l -n -t -u -p
