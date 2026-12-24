package expo.modules.ringer

import android.content.Context
import android.media.AudioManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Android plays an app's sounds even while the phone is on silent or vibrate, and expo-audio's
 * `playsInSilentMode` only works on iPhones. This lets the app stay quiet by itself.
 */
class RingerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Ringer")

    Function("isSilent") {
      val audio = appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
      audio != null && audio.ringerMode != AudioManager.RINGER_MODE_NORMAL
    }
  }
}
