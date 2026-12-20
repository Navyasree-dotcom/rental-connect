#!/bin/bash
cd /home/z/my-project/.next/standalone
while true; do
  HOSTNAME=0.0.0.0 PORT=3000 node server.js 2>&1
  echo "Server exited, restarting in 2s..."
  sleep 2
done