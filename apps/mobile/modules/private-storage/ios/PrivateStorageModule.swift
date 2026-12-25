import ExpoModulesCore

/**
 iCloud and computer backups include an app's documents folder by default. This marks the
 folders holding the database and the attachments as excluded, each time the app starts.
 Excluding a folder covers everything inside it, including files added later.
 */
public class PrivateStorageModule: Module {
  /// Match expo-sqlite's default directory and src/services/media.ts.
  private static let folders = ["SQLite", "media"]

  public func definition() -> ModuleDefinition {
    Name("PrivateStorage")

    OnCreate {
      guard let documents = self.appContext?.config.documentDirectory else {
        return
      }
      for folder in Self.folders {
        var url = documents.appendingPathComponent(folder, isDirectory: true)
        do {
          try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
          var values = URLResourceValues()
          values.isExcludedFromBackup = true
          try url.setResourceValues(values)
        } catch {
          log.error("Could not exclude \(folder) from backups: \(error.localizedDescription)")
        }
      }
    }
  }
}
