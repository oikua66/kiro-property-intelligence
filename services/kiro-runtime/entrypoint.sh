#!/bin/bash
# A fresh Coolify volume is owned by root: give it to the unprivileged user, then drop root for good.
set -e
chown -R 10001:10001 /data
exec setpriv --reuid=10001 --regid=10001 --clear-groups "$@"
