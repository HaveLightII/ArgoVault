package com.havelight.pypasswords

import android.os.Bundle
import android.util.Base64
import android.webkit.JavascriptInterface
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import org.json.JSONObject
import java.io.File

class AutofillSaveActivity : AutofillWindow() {
  private var ticket: String? = null
  private var channel: JavaScriptReplyProxy? = null
  @Volatile private var claimed = false
  private val expire = Runnable {
    val zh = resources.configuration.locales[0].language == "zh"
    dismiss(if (zh) "儲存請求已失效，請重新提交。" else "Save request expired. Submit the login again.")
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    ticket = WebsiteSave.ticket(intent)
    if (ticket == null) { finish(); return }
    loadWindow { view ->
      view.addJavascriptInterface(SaveVault(this), "PwSave")
      WebViewCompat.addWebMessageListener(view, "WebsiteSave", setOf("https://appassets.androidplatform.net")) {
        _, message, _, mainFrame, reply ->
        if (!mainFrame || isFinishing) return@addWebMessageListener
        when (message.data) {
          "ready" -> { channel = reply; if (hasWindowFocus() && !claimed) reply.postMessage("pending") }
          "claim" -> if (reply === channel && !claimed && hasWindowFocus()) {
            val id = ticket ?: return@addWebMessageListener
            val login = WebsiteSave.take(id)
            if (login == null) expire.run() else {
              claimed = true
              reply.postMessage(login.put("id", id).toString())
            }
          }
          else -> if (reply === channel && claimed) {
            val result = runCatching { JSONObject(message.data.orEmpty()) }.getOrNull()
            if (result?.optString("id") == ticket) dismiss(result?.optString("notice").orEmpty())
          }
        }
      }
    }
    window.decorView.postDelayed(expire, 90000)
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        web.evaluateJavascript("window.__pwBack && window.__pwBack()") { if (it != "true") dismiss() }
      }
    })
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus && !claimed && !isFinishing) channel?.postMessage("pending")
  }

  private fun dismiss(notice: String = "") {
    if (isFinishing) return
    claimed = false
    if (notice.isNotEmpty()) Toast.makeText(this, notice, Toast.LENGTH_LONG).show()
    finish()
  }

  override fun onStop() {
    dismiss()
    super.onStop()
  }

  override fun onDestroy() {
    claimed = false
    ticket?.let { WebsiteSave.take(it) }
    window.decorView.removeCallbacks(expire)
    channel = null
    super.onDestroy()
  }

  private class SaveVault(private val activity: AutofillSaveActivity) : AutofillVault(activity.dataDir) {
    @JavascriptInterface
    fun replace(name: String, expected: String, ciphertext: String, meta: String): String {
      if (!activity.claimed || expected.length != 64 || !VaultFiles.safeName(name)) return "expired"
      return runCatching {
        val bytes = Base64.decode(ciphertext, Base64.NO_WRAP)
        val tmp = File.createTempFile("save-", ".tmp", vault)
        try {
          tmp.writeBytes(bytes)
          check(tmp.readBytes().contentEquals(bytes))
          if (!activity.claimed) return "expired"
          VaultFiles.change(vault, name, expected, tmp).also {
            if (it == "ok") activity.runOnUiThread { WebsiteSave.onSaved?.invoke(name, ciphertext, meta) }
          }
        } finally { tmp.delete() }
      }.getOrDefault("error")
    }
  }
}
