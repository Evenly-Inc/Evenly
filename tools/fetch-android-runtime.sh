#!/bin/sh
# Downloads the Bare runtime for Android (Apache-2.0, by Holepunch) and checks it.
set -e
cd "$(dirname "$0")/.."
V=v2.5.5
curl -fL --retry 5 -o /tmp/bare-kit.zip "https://github.com/holepunchto/bare-kit/releases/download/$V/prebuilds.zip"
echo "fc68740347c8532ba49d45bf61fae9ca1f1040dc7d6c99f2f92dc30c40e84e46  /tmp/bare-kit.zip" | sha256sum -c -
mkdir -p android/app/libs && unzip -qo /tmp/bare-kit.zip 'android/bare-kit/*' -d /tmp/bare-kit
rm -rf android/app/libs/bare-kit && mv /tmp/bare-kit/android/bare-kit android/app/libs/
