# Branch test APK workflow

File: `.github/workflows/android-test-apk.yml`. The template uses Bun; replace the setup, install, and `bunx` lines for another package manager. Replace each `<sha>` with the full commit SHA of the release you reviewed.

```yaml
name: Android Test APK

# Manual-only: builds a DEBUG APK from the branch given as input for device testing.
# Creates no tags, releases or updater artifacts.
on:
  workflow_dispatch:
    inputs:
      branch:
        description: 'Branch to build'
        required: true
        default: 'main'
        type: string

permissions:
  contents: read

concurrency:
  group: android-test-apk-${{ inputs.branch }}
  cancel-in-progress: true

jobs:
  build-android-test-apk:
    name: Build Android debug APK (${{ inputs.branch }})
    runs-on: ubuntu-latest
    timeout-minutes: 60

    steps:
      - name: Checkout selected branch
        uses: actions/checkout@<sha> # v7
        with:
          ref: ${{ inputs.branch }}
          persist-credentials: false

      - name: Setup Bun
        uses: oven-sh/setup-bun@<sha> # v2
        with:
          bun-version: latest

      - name: Setup Java
        uses: actions/setup-java@<sha> # v6
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@<sha> # v6

      - name: Setup NDK
        uses: nttld/setup-ndk@<sha> # v1
        id: setup-ndk
        with:
          ndk-version: r26d
          add-to-path: false

      - name: Set Android Environment Variables
        run: |
          echo "ANDROID_HOME=/usr/local/lib/android/sdk" >> $GITHUB_ENV
          echo "NDK_HOME=${{ steps.setup-ndk.outputs.ndk-path }}" >> $GITHUB_ENV

      - name: Setup Rust targets for Android
        run: rustup target add aarch64-linux-android

      - name: Rust Cache
        uses: swatinem/rust-cache@<sha> # v2
        with:
          workspaces: './src-tauri -> target'
          prefix-key: 'v1-tauri-android-test'
          cache-all-crates: 'true'

      - name: Install Node dependencies
        run: bun install --frozen-lockfile

      - name: Initialize Android Project
        run: bunx tauri android init

      - name: Build debug APK (arm64)
        run: bunx tauri android build --apk --debug --target aarch64

      - name: Locate APK
        id: apk
        run: |
          APK=$(find src-tauri/gen/android/app/build/outputs/apk -type f -name "*.apk" | head -n 1)
          if [ -z "$APK" ]; then
            echo "::error::No APK produced"
            exit 1
          fi
          echo "path=$APK" >> $GITHUB_OUTPUT

      - name: Sanitize branch name for artifact
        id: safe
        env:
          BRANCH: ${{ inputs.branch }}
        run: echo "name=$(printf '%s' "$BRANCH" | tr -c 'A-Za-z0-9._-' '-')" >> "$GITHUB_OUTPUT"

      - name: Upload APK
        uses: actions/upload-artifact@<sha> # v7
        with:
          name: my-app-test-${{ steps.safe.outputs.name }}-${{ github.run_number }}
          path: ${{ steps.apk.outputs.path }}
          if-no-files-found: error
          retention-days: 14
```

Change the artifact prefix `my-app-test` to the app's name.

## Dispatch

Default branch (UI): Actions → workflow → Run workflow. Choose the default branch in "Use workflow from", then enter the target branch in `branch`.

Target branch that contains the workflow (API, before merge):

```sh
gh api -X POST repos/<owner>/<repo>/actions/workflows/android-test-apk.yml/dispatches \
  -f ref=<branch> -f inputs[branch]=<branch>
gh run list --workflow=android-test-apk.yml --limit 2
```

The APK is in the run's Artifacts section once the run completes.
