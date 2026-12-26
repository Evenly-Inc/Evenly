# Local validation

Use this optional, complementary check on a trusted developer machine (Windows, Linux, macOS or WSL with the required browser and peer networking support). Do not register an unrestricted self-hosted GitHub Actions runner for this public repository.

## Before opening or updating a pull request

Use Node 22, matching the existing build configuration. In a clean checkout of the exact proposed commit:

```sh
npm ci
npx --no-install playwright-core install --only-shell chromium
npm run check:local
git diff --exit-code -- ui/index.html ui/cities.js
git rev-parse HEAD
```

On Linux, if the browser's system libraries are missing, install the Playwright dependencies once using `npx --no-install playwright-core install --with-deps --only-shell chromium` on a machine where you are allowed to install packages. Alternatively set `CHROMIUM_PATH` to a compatible installed Chromium binary. The local suite runs the existing core tests, rebuilds the UI, checks private loopback preview room lifecycle and messaging, and tests browser chat scrolling. It fails on the first unsuccessful command. Regenerate and commit any intended UI changes, then check the resulting exact commit. Do not ignore a failure or claim a pass when a machine cannot run the test.

## Native builds and network tests

Follow the Android and iPhone build instructions in the README on machines with the relevant SDKs. iPhone builds require macOS and Xcode. Use separate synthetic test peers for network/device checks, not real profiles. The Checks GitHub workflow runs the core, preview and browser regression suite on every pull request, and adds the real Android app on an emulator when a change is about to land on `main`. The label `full` on a pull request runs that emulator test earlier, and the label `apk` builds an installable Android app; the Apps workflow can also be started by hand. The Nightly workflow runs the iPhone build and simulator test, the oldest supported Android and the real internet test on `main`, and can be started by hand on a branch, for everything or for one part. Only the build of `main` can read the release signing key. Local checks are useful for fast feedback, but do not replace independent hosted checks.

Record the exact tested commit, platform/toolchain, results, and limitations in the pull request. A manual hosted run, if needed, should be coordinated rather than duplicated. Do not merge until independent review and required checks pass.
