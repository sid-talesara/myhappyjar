package expo.modules.photoshrinker

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import androidx.annotation.RequiresApi
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.UUID
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private const val JPEG_QUALITY = 88

/**
 * Copies a photo at a smaller size and the right way up, without ever holding all of it in memory.
 * expo-image-picker and expo-image-manipulator open photos at full size, which for the 50 to 200
 * megapixel cameras of many Android phones is enough for the system to close the app.
 */
class PhotoShrinkerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PhotoShrinker")

    /** The copy's short side is at most `shortest` pixels and its long side at most `longest`. */
    AsyncFunction("shrink") { uri: String, shortest: Int, longest: Int ->
      try {
        val source = File(requireNotNull(Uri.parse(uri).path))
        val scale = { width: Int, height: Int ->
          min(1.0, min(shortest.toDouble() / min(width, height), longest.toDouble() / max(width, height)))
        }
        val small = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) decode(source, scale) else decodeOnOlderPhones(source, scale)
        val photo = if (small.hasAlpha()) onWhite(small) else small
        val target = File(requireNotNull(appContext.reactContext).cacheDir, "photo-${UUID.randomUUID()}.jpg")
        target.outputStream().use { photo.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, it) }
        photo.recycle()
        Uri.fromFile(target).toString()
      } catch (cause: OutOfMemoryError) {
        throw CodedException("ERR_PHOTO_SHRINKER", "The photo is too large for this phone", cause)
      } catch (cause: Exception) {
        throw CodedException("ERR_PHOTO_SHRINKER", "The photo could not be read", cause)
      }
    }
  }

  /** ImageDecoder turns the photo upright by itself, and gives its size as already turned. */
  @RequiresApi(Build.VERSION_CODES.P)
  private fun decode(source: File, scale: (Int, Int) -> Double): Bitmap =
    ImageDecoder.decodeBitmap(ImageDecoder.createSource(source)) { decoder, info, _ ->
      val (width, height) = info.size.run { width to height }
      val by = scale(width, height)
      decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
      if (by < 1) decoder.setTargetSize(max(1, (width * by).roundToInt()), max(1, (height * by).roundToInt()))
    }

  private fun decodeOnOlderPhones(source: File, scale: (Int, Int) -> Double): Bitmap {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(source.path, bounds)
    require(bounds.outWidth > 0 && bounds.outHeight > 0)
    val by = scale(bounds.outWidth, bounds.outHeight)
    var sample = 1
    while (sample * 2 <= 1 / by) sample *= 2
    val rough = requireNotNull(BitmapFactory.decodeFile(source.path, BitmapFactory.Options().apply { inSampleSize = sample }))

    val rest = min(1.0, by * bounds.outWidth / rough.width).toFloat()
    val upright = Matrix().apply {
      postScale(rest, rest)
      when (ExifInterface(source.path).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
        ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> postScale(-1f, 1f)
        ExifInterface.ORIENTATION_ROTATE_180 -> postRotate(180f)
        ExifInterface.ORIENTATION_FLIP_VERTICAL -> postScale(1f, -1f)
        ExifInterface.ORIENTATION_TRANSPOSE -> { postRotate(90f); postScale(-1f, 1f) }
        ExifInterface.ORIENTATION_ROTATE_90 -> postRotate(90f)
        ExifInterface.ORIENTATION_TRANSVERSE -> { postRotate(270f); postScale(-1f, 1f) }
        ExifInterface.ORIENTATION_ROTATE_270 -> postRotate(270f)
      }
    }
    return Bitmap.createBitmap(rough, 0, 0, rough.width, rough.height, upright, true)
  }

  private fun onWhite(picture: Bitmap): Bitmap {
    val page = Bitmap.createBitmap(picture.width, picture.height, Bitmap.Config.ARGB_8888)
    Canvas(page).apply {
      drawColor(Color.WHITE)
      drawBitmap(picture, 0f, 0f, null)
    }
    picture.recycle()
    return page
  }
}
