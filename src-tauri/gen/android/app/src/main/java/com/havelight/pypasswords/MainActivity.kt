package com.havelight.pypasswords

import android.os.Bundle
import android.os.FileObserver
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONObject
import java.util.concurrent.Executors
import java.io.File

class MainActivity : TauriActivity() {
  private val observers = mutableListOf<FileObserver>()

  private val vaultWorker = Executors.newSingleThreadExecutor()
  private var vaultChannel: JavaScriptReplyProxy? = null
  private val vaultChanged: (String, String, String) -> Unit = { name, bytes, meta ->
    vaultChannel?.postMessage(JSONObject().put("name", name).put("bytes", bytes).put("meta", JSONObject(meta)).toString())
    Unit
  }

  override fun onWebViewCreate(webView: WebView) {
    webView.addJavascriptInterface(PwBio(this, webView), "PwBio")
    if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
      val origins = setOf("http://tauri.localhost", "https://tauri.localhost")
      WebViewCompat.addWebMessageListener(webView, "VaultWrite", origins) { _, message, _, mainFrame, reply ->
        if (!mainFrame) return@addWebMessageListener
        if (message.data == "ready") {
          vaultChannel = reply
          return@addWebMessageListener
        }
        val req = runCatching { JSONObject(message.data.orEmpty()) }.getOrNull() ?: return@addWebMessageListener
        val id = req.optString("id")
        val name = req.optString("name")
        if (!id.matches(Regex("[a-f0-9]{16}")) || !VaultFiles.safeName(name)) {
          reply.postMessage(JSONObject().put("id", id).put("result", "error").toString())
          return@addWebMessageListener
        }
        val dir = File(dataDir, "vault")
        vaultWorker.execute {
          val result = runCatching {
            when (req.getString("op")) {
              "put" -> VaultFiles.change(dir, name, req.getString("expected"), File(dir, "$name.$id.bin.tmp"))
              "delete" -> VaultFiles.change(dir, name, req.getString("expected"), null)
              "damaged-delete" -> VaultFiles.deleteDamaged(dir, name, req.getString("expected"))
              else -> error("unknown operation")
            }
          }.getOrDefault("error")
          runOnUiThread {
            if (!isDestroyed) reply.postMessage(JSONObject().put("id", id).put("result", result).toString())
          }
        }
      }
      WebsiteSave.onSaved = vaultChanged
    }
    super.onWebViewCreate(webView)
  }

  private fun flagFiles() = listOf(File(dataDir, "secure.flag"), File(filesDir, "secure.flag"))

  // Fails closed. No flag file yet (first launch, or the frontend failed to write it) means on,
  // matching the frontend default. Otherwise it is off only if every existing file reads "0"; a
  // read error, an empty file (e.g. caught mid-write) or any other content counts as on. The
  // frontend writes only "0" or "1", so normally this equals "on if any existing file reads 1".
  private fun applySecure() {
    val values = flagFiles().mapNotNull {
      try { if (it.exists()) it.readText().trim() else null } catch (e: Exception) { "" }
    }
    val on = values.isEmpty() || values.any { it != "0" }
    runOnUiThread {
      if (on) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
      else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }
  }

  private fun watch(dir: File) {
    @Suppress("DEPRECATION")
    val observer = object : FileObserver(
      dir.path,
      FileObserver.CLOSE_WRITE or FileObserver.MOVED_TO or FileObserver.CREATE
    ) {
      override fun onEvent(event: Int, path: String?) {
        if (path == "secure.flag") applySecure()
      }
    }
    observer.startWatching()
    observers.add(observer)
  }

  private fun findWebView(v: View): WebView? {
    if (v is WebView) return v
    if (v is ViewGroup) {
      for (i in 0 until v.childCount) {
        val r = findWebView(v.getChildAt(i))
        if (r != null) return r
      }
    }
    return null
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    applySecure()
    watch(dataDir)
    if (filesDir.path != dataDir.path) watch(filesDir)
    val root = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
      val types = WindowInsetsCompat.Type.systemBars() or
        WindowInsetsCompat.Type.displayCutout() or
        WindowInsetsCompat.Type.ime()
      val bars = insets.getInsets(types)
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      WindowInsetsCompat.CONSUMED
    }
    ViewCompat.requestApplyInsets(root)
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        val wv = findWebView(root)
        if (wv == null) { finish(); return }
        wv.evaluateJavascript("(function(){return window.__pwBack?window.__pwBack():false})()") { r ->
          if (r != "true") finish()
        }
      }
    })
  }

  override fun onDestroy() {
    if (WebsiteSave.onSaved === vaultChanged) WebsiteSave.onSaved = null
    vaultWorker.shutdown()
    observers.forEach { it.stopWatching() }
    observers.clear()
    super.onDestroy()
  }
}
