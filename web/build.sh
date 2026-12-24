#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out=build/site
rm -rf "$out"
mkdir -p "$out"
blood build folio.wasm --target wasm32-unknown-unknown --emit cdylib --opt z -o "$out/folio.wasm"
chmod 644 "$out/folio.wasm"
cp web/*.html web/*.css web/*.js wasm/folio.js examples/harbor.folio "$out"
