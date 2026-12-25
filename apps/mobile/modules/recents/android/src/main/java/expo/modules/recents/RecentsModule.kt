package expo.modules.recents

import android.os.Build
import android.view.WindowManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Android takes the picture for its recent apps view as the app is left, before React can draw
 * a cover over the notes. This asks Android not to take one.
 */
class RecentsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Recents")

    Function("setHidden") { hidden: Boolean ->
      val activity = appContext.currentActivity ?: return@Function
      activity.runOnUiThread {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          activity.setRecentsScreenshotEnabled(!hidden)
        } else if (hidden) {
          // Before Android 13 the only way also stops the user's own screenshots.
          activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        } else {
          activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
      }
    }
  }
}
