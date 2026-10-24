set -eu
ssh-keygen -A
runuser -u inspector -- python3 -m http.server 8080 --bind 127.0.0.1 >/tmp/user-http.log 2>&1 &
python3 -m http.server 8081 --bind 127.0.0.1 >/tmp/root-http.log 2>&1 &
exec /usr/sbin/sshd -D -e -o PasswordAuthentication=yes -o PermitRootLogin=no
