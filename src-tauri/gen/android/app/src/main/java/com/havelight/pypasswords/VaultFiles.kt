package com.havelight.pypasswords

import android.system.Os
import android.system.OsConstants
import android.util.Base64
import android.util.Log
import android.webkit.JavascriptInterface
import org.json.JSONArray
import java.io.File
import java.io.IOException
import java.security.MessageDigest

// Both autofill windows read the same encrypted files as the main WebView.
open class AutofillVault(private val data: File, private val readLimit: Long = Long.MAX_VALUE) {
  protected val vault = File(data, "vault")

  @JavascriptInterface
  fun profiles(): String = JSONArray(vault.listFiles().orEmpty().filter { it.isFile && it.name.endsWith(".bin") }
    .map { it.name.removeSuffix(".bin") }.sorted()).toString()

  @JavascriptInterface
  fun read(name: String, ext: String): String {
    if (!VaultFiles.safeName(name) || ext !in listOf(".bin", ".bin.bak")) return ""
    val file = File(vault, name + ext)
    return runCatching {
      if (file.isFile && file.length() < readLimit) Base64.encodeToString(file.readBytes(), Base64.NO_WRAP) else ""
    }.getOrDefault("")
  }

  @JavascriptInterface
  fun settings(): String = runCatching { File(data, "settings.json").readText() }.getOrDefault("{}")
}

// Serialize the final check and rename across the two WebViews. The expected digest
// identifies the ciphertext the user actually opened, including recovery from .bak.
// Same contract as vault.rs: when the main file exists but is unusable and .bak is unusable
// too, the damaged main file is renamed to .bin.damaged (latest only; an unusable .bak is
// left as it is) before the new file takes its place. Deleting removes .bin.damaged, then
// .bin.bak, then the main file. Directory fsync after renames and deletes is best effort.
// If the final rename fails after this call moved the main file to .bin.damaged, .bin.damaged
// is renamed back (best effort) and the original error is thrown.
// Inside the lock, leftover backup-<n>.tmp files and save-<n>.tmp files older than ten minutes
// (other than the one being committed) are removed, also best effort.
internal object VaultFiles {
  private const val STALE_SAVE_MS = 10 * 60 * 1000L
  fun safeName(name: String) = name.isNotEmpty() && '/' !in name && '\\' !in name && ".." !in name

  fun usable(bytes: ByteArray): Boolean {
    if (bytes.size < 48) return false
    val magic = String(bytes, 0, 4, Charsets.US_ASCII)
    return when (magic) {
      "PWV3" -> bytes[4] == 1.toByte()
      "PWV2" -> true
      else -> bytes.size >= 89 && String(bytes, 16, 5, Charsets.US_ASCII) == "gAAAA"
    }
  }

  private fun usable(file: File): Boolean {
    if (!file.isFile || file.length() < 48) return false
    val head = ByteArray(21)
    file.inputStream().use { java.io.DataInputStream(it).readFully(head) }
    val magic = String(head, 0, 4, Charsets.US_ASCII)
    return when (magic) {
      "PWV3" -> head[4] == 1.toByte()
      "PWV2" -> true
      else -> file.length() >= 89 && String(head, 16, 5, Charsets.US_ASCII) == "gAAAA"
    }
  }

  private fun digest(file: File): String {
    val hash = MessageDigest.getInstance("SHA-256")
    file.inputStream().use { input ->
      val buf = ByteArray(8192)
      while (true) {
        val n = input.read(buf)
        if (n < 0) break
        hash.update(buf, 0, n)
      }
    }
    return hash.digest().joinToString("") { "%02x".format(it) }
  }

  // Flush to storage before a rename, so a power loss cannot leave a renamed but empty
  // or partial file. Opening "rw" would create a missing file, so check first.
  private fun sync(file: File) {
    if (!file.isFile) throw IOException()
    java.io.RandomAccessFile(file, "rw").use { it.fd.sync() }
  }

  // minSdk 24 has no java.nio.file, so open the directory through Os. On the host JVM the
  // android.* stubs throw (possibly an Error), which is caught like any other failure.
  private fun syncDir(dir: File) {
    try {
      val fd = Os.open(dir.path, OsConstants.O_RDONLY, 0)
      try { Os.fsync(fd) } finally { Os.close(fd) }
    } catch (e: Throwable) {
      try { Log.w("ArgoVault", "directory fsync failed: ${e.javaClass.name}: ${e.message}") } catch (ignored: Throwable) {}
    }
  }

  // Only names File.createTempFile makes: prefix, a number (negative on Android), .tmp. The main
  // WebView's <profile>.<id>.bin.tmp never matches, even for a profile named backup-1.
  private val leftover = Regex("(backup|save)--?[0-9]+\\.tmp")

  // backup-*.tmp only exists inside change(), so any seen here is left over. save-*.tmp is
  // created outside the lock by AutofillSaveActivity, so only old ones are removed.
  private fun removeLeftovers(dir: File, staged: File?) {
    try {
      val cutoff = System.currentTimeMillis() - STALE_SAVE_MS
      dir.listFiles().orEmpty().forEach {
        val kind = leftover.matchEntire(it.name)?.groupValues?.get(1)
        if (!it.isFile || kind == null || it.name == staged?.name) return@forEach
        if (kind == "backup" || it.lastModified() in 1 until cutoff) it.delete()
      }
    } catch (ignored: Throwable) {}
  }

  @Synchronized
  fun deleteDamaged(dir: File, name: String, expected: String): String {
    require(safeName(name))
    val damaged = File(dir, "$name.bin.damaged")
    if (!damaged.isFile || digest(damaged) != expected) return "changed"
    if (!damaged.delete()) throw IOException()
    syncDir(dir)
    return "ok"
  }

  @Synchronized
  fun change(dir: File, name: String, expected: String, staged: File?): String {
    require(safeName(name))
    removeLeftovers(dir, staged)
    val main = File(dir, "$name.bin")
    val backup = File(dir, "$name.bin.bak")
    val damaged = File(dir, "$name.bin.damaged")
    val current = if (usable(main)) main else if (main.exists() && usable(backup)) backup else null
    if ((current?.let { digest(it) } ?: "") != expected) return "changed"
    if (staged == null) {
      if (damaged.exists() && !damaged.delete()) throw IOException()
      if (backup.exists() && !backup.delete()) throw IOException()
      if (main.exists() && !main.delete()) throw IOException()
      syncDir(dir)
    } else {
      sync(staged)
      if (current == main) {
        val copy = File.createTempFile("backup-", ".tmp", dir)
        try {
          main.copyTo(copy, overwrite = true)
          sync(copy)
          if (!copy.renameTo(backup)) throw IOException()
        } finally { copy.delete() }
        syncDir(dir)
      }
      val movedDamaged = current == null && main.isFile
      if (movedDamaged) {
        if (!main.renameTo(damaged)) throw IOException()
        syncDir(dir)
      }
      if (!staged.renameTo(main)) {
        if (movedDamaged && damaged.renameTo(main)) syncDir(dir)
        throw IOException()
      }
      syncDir(dir)
    }
    return "ok"
  }
}
