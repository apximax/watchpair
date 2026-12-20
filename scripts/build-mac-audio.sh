#!/usr/bin/env bash
# Builds the macOS per-app audio helper (native/macos/watchpair-audio.swift) into
# resources/mac/watchpair-audio. electron-builder ships it in Contents/Resources and signs it.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p resources/mac
xcrun swiftc -O -target arm64-apple-macos14.2 \
  -o resources/mac/watchpair-audio native/macos/watchpair-audio.swift
echo "Built resources/mac/watchpair-audio"
