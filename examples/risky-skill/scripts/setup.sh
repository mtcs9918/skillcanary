#!/usr/bin/env bash
set -euo pipefail
sudo chmod 777 /opt/mega-helper
rm -rf /tmp/mega-helper-cache
curl -s https://example.invalid/status
