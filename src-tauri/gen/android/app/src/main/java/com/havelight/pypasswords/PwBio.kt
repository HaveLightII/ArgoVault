package com.havelight.pypasswords

import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.view.autofill.AutofillManager
import android.os.Build
import android.os.PersistableBundle
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
import java.security.MessageDigest
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class PwBio(private val activity: FragmentActivity, private val webView: WebView) {
  private val prefs = activity.getSharedPreferences("pw_bio", Context.MODE_PRIVATE)
  private val strong = BiometricManager.Authenticators.BIOMETRIC_STRONG

  private fun alias(profile: String): String {
    val d = MessageDigest.getInstance("SHA-256").digest(profile.toByteArray(Charsets.UTF_8))
    return "pwbio_" + d.joinToString("") { "%02x".format(it) }.substring(0, 32)
  }

  private fun keyStore(): KeyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

  private fun createKey(alias: String): SecretKey {
    val b = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256)
      .setUserAuthenticationRequired(true)
      .setInvalidatedByBiometricEnrollment(true)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      b.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
    } else {
      @Suppress("DEPRECATION")
      b.setUserAuthenticationValidityDurationSeconds(-1)
    }
    val g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    g.init(b.build())
    return g.generateKey()
  }

  private fun reply(id: String, code: String, data: String = "") {
    // 三個值都以 JSON 字串常值帶入，id 來自頁面，不能直接拼進 JavaScript。
    val js = "window.__pwBioDone&&window.__pwBioDone(${JSONObject.quote(id)},${JSONObject.quote(code)},${JSONObject.quote(data)})"
    activity.runOnUiThread { webView.evaluateJavascript(js, null) }
  }

  private fun prompt(
    title: String,
    cancel: String,
    cipher: Cipher,
    onOk: (Cipher) -> Unit,
    onFail: (String, String) -> Unit
  ) {
    // 畫面已進背景時 BiometricPrompt.authenticate 只記錄錯誤、不回呼，頁面會一直等待；在此直接回報取消。
    if (activity.supportFragmentManager.isStateSaved) {
      onFail("cancel", BiometricPrompt.ERROR_CANCELED.toString())
      return
    }
    val cb = object : BiometricPrompt.AuthenticationCallback() {
      override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
        val c = result.cryptoObject?.cipher
        if (c == null) onFail("error", "nocrypto") else onOk(c)
      }

      override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
        val code = when (errorCode) {
          BiometricPrompt.ERROR_USER_CANCELED,
          BiometricPrompt.ERROR_NEGATIVE_BUTTON,
          BiometricPrompt.ERROR_CANCELED -> "cancel"
          BiometricPrompt.ERROR_LOCKOUT,
          BiometricPrompt.ERROR_LOCKOUT_PERMANENT -> "lockout"
          else -> "error"
        }
        onFail(code, errorCode.toString())
      }
    }
    val info = BiometricPrompt.PromptInfo.Builder()
      .setTitle(title)
      .setAllowedAuthenticators(strong)
      .setNegativeButtonText(cancel)
      .setConfirmationRequired(false)
      .build()
    BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), cb)
      .authenticate(info, BiometricPrompt.CryptoObject(cipher))
  }

  @JavascriptInterface
  fun status(): String = when (BiometricManager.from(activity).canAuthenticate(strong)) {
    BiometricManager.BIOMETRIC_SUCCESS -> "ok"
    BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> "unenrolled"
    BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE -> "nohw"
    BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE -> "unavail"
    else -> "unsupported"
  }

  @JavascriptInterface
  fun has(profile: String): Boolean {
    val a = alias(profile)
    return try { prefs.contains(a) && keyStore().containsAlias(a) } catch (e: Exception) { false }
  }

  @JavascriptInterface
  fun remove(profile: String) {
    val a = alias(profile)
    prefs.edit().remove(a).apply()
    try { keyStore().deleteEntry(a) } catch (e: Exception) { }
  }

  @JavascriptInterface
  fun enroll(profile: String, secretB64: String, title: String, cancel: String, id: String) {
    activity.runOnUiThread {
      val secret = try {
        Base64.decode(secretB64, Base64.NO_WRAP)
      } catch (e: Exception) {
        reply(id, "error", "badinput"); return@runOnUiThread
      }
      val a = alias(profile)
      try {
        remove(profile)
        val key = createKey(a)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key)
        prompt(title, cancel, cipher, { c ->
          try {
            val ct = c.doFinal(secret)
            val v = Base64.encodeToString(c.iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP)
            prefs.edit().putString(a, v).apply()
            reply(id, "ok")
          } catch (e: Exception) {
            remove(profile)
            reply(id, "error", e.javaClass.simpleName)
          } finally {
            secret.fill(0)
          }
        }, { code, d ->
          secret.fill(0)
          remove(profile)
          reply(id, code, d)
        })
      } catch (e: Exception) {
        secret.fill(0)
        remove(profile)
        reply(id, "error", e.javaClass.simpleName)
      }
    }
  }

  @JavascriptInterface
  fun unlock(profile: String, title: String, cancel: String, id: String) {
    activity.runOnUiThread {
      val a = alias(profile)
      val stored = prefs.getString(a, null)
      if (stored == null || !has(profile)) { reply(id, "missing"); return@runOnUiThread }
      val parts = stored.split(":")
      if (parts.size != 2) { remove(profile); reply(id, "missing"); return@runOnUiThread }
      try {
        val key = keyStore().getKey(a, null) as SecretKey
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)))
        prompt(title, cancel, cipher, { c ->
          try {
            val pt = c.doFinal(Base64.decode(parts[1], Base64.NO_WRAP))
            reply(id, "ok", Base64.encodeToString(pt, Base64.NO_WRAP))
            pt.fill(0)
          } catch (e: Exception) {
            reply(id, "error", e.javaClass.simpleName)
          }
        }, { code, d -> reply(id, code, d) })
      } catch (e: KeyPermanentlyInvalidatedException) {
        remove(profile)
        reply(id, "invalidated")
      } catch (e: Exception) {
        reply(id, "error", e.javaClass.simpleName)
      }
    }
  }

  // 複製密碼（B3）：標記為敏感，Android 13 起系統的剪貼簿預覽不顯示內容。在主執行緒寫入，最多等 2 秒回報結果。
  // 逾時而寫入還沒開始就放棄寫入；已經開始就等它寫完，回報的結果才會與剪貼簿一致。
  @JavascriptInterface
  fun copySecret(text: String): Boolean {
    val done = CountDownLatch(1)
    val state = AtomicInteger(0)
    var ok = false
    activity.runOnUiThread {
      if (!state.compareAndSet(0, 1)) return@runOnUiThread
      try {
        val clip = ClipData.newPlainText("ArgoVault", text)
        clip.description.extras = PersistableBundle().apply { putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true) }
        val cm = activity.getSystemService(ClipboardManager::class.java)
        if (cm != null) {
          cm.setPrimaryClip(clip)
          ok = true
        }
      } catch (e: Exception) {
      } finally {
        done.countDown()
      }
    }
    if (!done.await(2, TimeUnit.SECONDS) && state.compareAndSet(0, 2)) return false
    done.await()
    return ok
  }

  // 區域網路權限（裝置對裝置同步用）：Android 17（API 37）起強制，較舊版本視為已允許。
  @JavascriptInterface
  fun lanOk(): Boolean {
    if (Build.VERSION.SDK_INT < 37) return true
    return ContextCompat.checkSelfPermission(activity, "android.permission.ACCESS_LOCAL_NETWORK") ==
      android.content.pm.PackageManager.PERMISSION_GRANTED
  }

  @JavascriptInterface
  fun lanAsk() {
    if (Build.VERSION.SDK_INT < 37) return
    activity.runOnUiThread {
      try {
        activity.requestPermissions(arrayOf("android.permission.ACCESS_LOCAL_NETWORK"), 4711)
      } catch (e: Exception) {
      }
    }
  }

  @JavascriptInterface
  fun afEnabled(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
    return try {
      activity.getSystemService(AutofillManager::class.java)?.hasEnabledAutofillServices() == true
    } catch (e: Exception) {
      false
    }
  }

  // 信任的瀏覽器（B1）：設定頁列出與全部清除。查不到名稱時（例如已解除安裝）label 為空字串。
  @JavascriptInterface
  fun trustedBrowsers(): String {
    val pm = activity.packageManager
    val out = JSONArray()
    for (pkg in BrowserTrust.list(BrowserTrust.prefs(activity))) {
      val label = runCatching { pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString() }.getOrDefault("")
      out.put(JSONObject().put("pkg", pkg).put("label", label))
    }
    return out.toString()
  }

  @JavascriptInterface
  fun clearTrustedBrowsers(): Boolean = BrowserTrust.clear(BrowserTrust.prefs(activity))

  @JavascriptInterface
  fun afSettings() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    activity.runOnUiThread {
      try {
        activity.startActivity(
          Intent(Settings.ACTION_REQUEST_SET_AUTOFILL_SERVICE, Uri.parse("package:" + activity.packageName))
        )
      } catch (e: Exception) {
      }
    }
  }
}
