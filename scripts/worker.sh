#!/bin/sh
set -eu
while true; do
  pnpm retention || printf '%s\n' 'AIRUS retention task failed' >&2
  tick=0
  while [ "$tick" -lt 60 ]; do
    pnpm notifications || printf '%s\n' 'AIRUS notification task failed' >&2
    tick=$((tick + 1))
    sleep 60
  done
done
