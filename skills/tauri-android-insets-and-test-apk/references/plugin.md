# Insets plugin files

Create `src-tauri/tauri-plugin-system-insets/` with these files.

## Cargo.toml

```toml
[package]
name = "tauri-plugin-system-insets"
version = "0.1.0"
edition = "2021"
rust-version = "1.90"
publish = false
links = "tauri-plugin-system-insets"

[dependencies]
tauri = "2"

[build-dependencies]
tauri-plugin = "2"
```

## build.rs

```rust
const COMMANDS: &[&str] = &[];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
```

## src/lib.rs

```rust
use tauri::{
    plugin::{Builder, TauriPlugin},
    Runtime,
};

/// Registers the native Android side of the plugin (see SystemInsetsPlugin.kt).
/// No-op on other platforms.
pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("system-insets")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin(
                "<package.of.plugin>",
                "SystemInsetsPlugin",
            )?;
            Ok(())
        })
        .build()
}
```

Replace `<package.of.plugin>` with the Kotlin package below.

## android/ files

Copy these from the Tauri CLI template `templates/plugin/android/` (`tauri-cli` crate). Replace `{{android_package_id}}` with the Kotlin package.

- `settings.gradle`
- `build.gradle.kts`
- `consumer-rules.pro`
- `.gitignore`
- `src/main/AndroidManifest.xml`

## android/src/main/java/<package path>/SystemInsetsPlugin.kt

```kotlin
package <package.of.plugin>

import android.app.Activity
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Plugin

/**
 * The Tauri activity calls enableEdgeToEdge(), so the WebView is laid out under
 * the system bars. Pad the WebView container by the system-bar and cutout insets,
 * and consume them so the WebView does not add its own offset.
 */
@TauriPlugin
class SystemInsetsPlugin(private val activity: Activity) : Plugin(activity) {
    override fun load(webView: WebView) {
        val host: View = (webView.parent as? ViewGroup) ?: webView
        ViewCompat.setOnApplyWindowInsetsListener(host) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        ViewCompat.requestApplyInsets(host)
    }
}
```

`Plugin.load(webView: WebView)` exists in the Tauri 2 Android runtime. The IME (keyboard) insets are not handled here. Add them separately if an input is covered by the keyboard.
