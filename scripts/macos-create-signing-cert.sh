#!/usr/bin/env bash
# Creates a self-signed code-signing identity for local macOS builds (see CLAUDE.md → Builds).
#
# Why: ad-hoc signatures change on every build, so macOS resets Screen Recording / System Audio
# permissions. A stable certificate gives the app a stable designated requirement, and the
# permissions survive rebuilds.
#
# Usage:
#   scripts/macos-create-signing-cert.sh           create the identity (asks for your macOS password once)
#   scripts/macos-create-signing-cert.sh --check   exit 1 with a hint if the identity is missing
#   scripts/macos-create-signing-cert.sh --delete  remove the certificate and its key from the keychain
set -euo pipefail

NAME="watchpair Local Signing"
KEYCHAIN="$HOME/Library/Keychains/login.keychain-db"

has_identity() {
  security find-identity -v -p codesigning | grep -q "\"$NAME\""
}

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "This script only runs on macOS." >&2
  exit 1
fi

case "${1:-}" in
  --check)
    if has_identity; then exit 0; fi
    echo "Missing macOS code-signing identity \"$NAME\"." >&2
    echo "Create it once with: npm run cert:mac" >&2
    exit 1
    ;;
  --delete)
    if security find-certificate -c "$NAME" "$KEYCHAIN" >/dev/null 2>&1; then
      security delete-identity -c "$NAME" "$KEYCHAIN"
      echo "Deleted \"$NAME\" from the login keychain."
    else
      echo "\"$NAME\" is not in the login keychain."
    fi
    exit 0
    ;;
  "") ;;
  *)
    echo "Unknown option: $1 (use --check or --delete)" >&2
    exit 2
    ;;
esac

if has_identity; then
  echo "\"$NAME\" already exists and is valid for code signing. Nothing to do."
  exit 0
fi

if security find-certificate -c "$NAME" "$KEYCHAIN" >/dev/null 2>&1; then
  echo "A certificate named \"$NAME\" exists but is not trusted for code signing." >&2
  echo "Remove it first with: scripts/macos-create-signing-cert.sh --delete" >&2
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

OPENSSL=/usr/bin/openssl
P12_PASS="$("$OPENSSL" rand -hex 16)"

"$OPENSSL" req -x509 -newkey rsa:2048 -nodes -days 3650 \
  -subj "/CN=$NAME" \
  -addext "keyUsage=critical,digitalSignature" \
  -addext "extendedKeyUsage=critical,codeSigning" \
  -addext "basicConstraints=critical,CA:false" \
  -keyout "$TMP/key.pem" -out "$TMP/cert.pem" 2>/dev/null

"$OPENSSL" pkcs12 -export -inkey "$TMP/key.pem" -in "$TMP/cert.pem" \
  -name "$NAME" -passout "pass:$P12_PASS" -out "$TMP/identity.p12"

# -T lets codesign use the private key without a keychain prompt.
security import "$TMP/identity.p12" -k "$KEYCHAIN" -P "$P12_PASS" -T /usr/bin/codesign >/dev/null

echo "Trusting the certificate for code signing only. macOS will ask for your password."
security add-trusted-cert -r trustRoot -p codeSign -k "$KEYCHAIN" "$TMP/cert.pem"

if has_identity; then
  echo "Done: \"$NAME\" is ready. Build with: npm run dist:mac"
else
  echo "The certificate was imported but is not listed as a valid code-signing identity." >&2
  security find-identity -p codesigning >&2
  exit 1
fi
