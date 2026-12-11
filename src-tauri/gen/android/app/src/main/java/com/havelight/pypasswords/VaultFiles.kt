package com.havelight.pypasswords

import android.util.Base64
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
internal object VaultFiles {
  fun safeName(name: String) = name.isNotEmpty() && '/' !in name && '\\' !in name && ".." !in name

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

  @Synchronized
  fun change(dir: File, name: String, expected: String, staged: File?): String {
    require(safeName(name))
    val main = File(dir, "$name.bin")
    val backup = File(dir, "$name.bin.bak")
    val current = if (usable(main)) main else if (main.exists() && usable(backup)) backup else null
    if ((current?.let { digest(it) } ?: "") != expected) return "changed"
    if (staged == null) {
      if (backup.exists() && !backup.delete()) throw IOException()
      if (main.exists() && !main.delete()) throw IOException()
    } else {
      sync(staged)
      if (current == main) {
        val copy = File.createTempFile("backup-", ".tmp", dir)
        try {
          main.copyTo(copy, overwrite = true)
          sync(copy)
          if (!copy.renameTo(backup)) throw IOException()
        } finally { copy.delete() }
      }
      if (!staged.renameTo(main)) throw IOException()
    }
    return "ok"
  }
}
