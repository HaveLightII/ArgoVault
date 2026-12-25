package com.havelight.pypasswords

import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import android.view.autofill.AutofillId
import android.view.autofill.AutofillManager
import android.view.autofill.AutofillValue
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import android.util.Base64
import java.io.File
import android.service.autofill.Dataset
import android.widget.FrameLayout
import android.widget.RemoteViews
import androidx.activity.OnBackPressedCallback
import androidx.annotation.RequiresApi
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject

abstract class AutofillWindow : AppCompatActivity() {
  protected lateinit var web: WebView
  protected lateinit var root: FrameLayout

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
  }

  protected fun loadWindow(configure: (WebView) -> Unit) {
    // 視窗（Theme.pypasswords.Autofill）與 WebView 皆透明：全程只在原畫面上以浮動卡片顯示
    // 生物辨識、解鎖、清單與連結詢問，不跳到主 App 畫面。
    web = WebView(this)
    web.setBackgroundColor(Color.TRANSPARENT)
    val s = web.settings
    s.javaScriptEnabled = true
    s.domStorageEnabled = true
    s.allowFileAccess = false
    s.allowContentAccess = false
    s.setSupportZoom(false)
    val loader = WebViewAssetLoader.Builder()
      .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
      .build()
    web.webViewClient = object : WebViewClient() {
      override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
        loader.shouldInterceptRequest(request.url) ?: WebResourceResponse("text/plain", "utf-8", null)

      override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true
    }
    configure(web)
    web.addJavascriptInterface(PwBio(this, web), "PwBio")

    root = FrameLayout(this)
    root.addView(web, FrameLayout.LayoutParams(-1, -1))
    setContentView(root)
    ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
      val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
      v.setPadding(b.left, b.top, b.right, b.bottom)
      insets
    }
    web.loadUrl("https://appassets.androidplatform.net/assets/argovault-af.html")
  }

  override fun onDestroy() {
    if (::web.isInitialized) {
      root.removeView(web)
      web.removeJavascriptInterface("PwAF")
      web.removeJavascriptInterface("PwSave")
      web.removeJavascriptInterface("PwBio")
      web.destroy()
    }
    super.onDestroy()
  }
}

@RequiresApi(Build.VERSION_CODES.O)
class AutofillAuthActivity : AutofillWindow() {
  private var passId: AutofillId? = null
  private var confirmId: AutofillId? = null
  private var userId: AutofillId? = null
  private var mode: String = "fill"

  @Suppress("DEPRECATION")
  private fun idExtra(name: String): AutofillId? =
    if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(name, AutofillId::class.java)
    else intent.getParcelableExtra<AutofillId>(name)

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    passId = idExtra("passId")
    confirmId = idExtra("confirmId")
    userId = idExtra("userId")
    mode = intent.getStringExtra("mode") ?: "fill"
    if (passId == null) {
      setResult(RESULT_CANCELED)
      finish()
      return
    }
    val domain = intent.getStringExtra("domain") ?: ""
    val pkg = intent.getStringExtra("pkg") ?: ""
    val cert = intent.getStringExtra("cert") ?: ""
    val req = JSONObject()
      .put("domain", domain)
      .put("scheme", intent.getStringExtra("scheme") ?: "")
      .put("pkg", pkg)
      .put("cert", cert)
      .put("label", intent.getStringExtra("label") ?: "")
      .put("mode", mode)
      .put("hasCurrent", intent.getBooleanExtra("hasCurrent", false))
      .put("targetCount", intent.getIntExtra("targetCount", 1))

    val trust = BrowserTrust(BrowserTrust.prefs(this), domain, pkg, cert)
    loadWindow { it.addJavascriptInterface(PwAF(this, req.toString(), trust), "PwAF") }
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        web.evaluateJavascript("window.__pwBack && window.__pwBack()") { if (it != "true") cancelFlow() }
      }
    })
  }

  fun cancelFlow() {
    setResult(RESULT_CANCELED)
    finish()
  }

  fun deliver(user: String, pass: String) {
    val pid = passId ?: return cancelFlow()
    val pres = RemoteViews(packageName, android.R.layout.simple_list_item_1)
    pres.setTextViewText(android.R.id.text1, "ArgoVault")
    val b = Dataset.Builder()
    b.setValue(pid, AutofillValue.forText(pass), pres)
    if (mode == "generate") {
      // Same generated value in the confirmation field; the username and
      // any current-password field are left exactly as they are.
      val cid = confirmId
      if (cid != null && cid != pid) b.setValue(cid, AutofillValue.forText(pass), pres)
    } else {
      val uid = userId
      if (uid != null && uid != pid && user.isNotEmpty()) b.setValue(uid, AutofillValue.forText(user), pres)
    }
    setResult(RESULT_OK, Intent().putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, b.build()))
    finish()
  }
}

// 信任的瀏覽器（B1）：網站請求的網址由發出請求的 App 回報，ArgoVault 無法查證。
// 以套件名稱對應簽章憑證 SHA-256，存在本 App 的 SharedPreferences（備份與裝置移轉皆排除），不同步也不匯出。
// domain 為空表示 App 請求，一律不信任也不可加入；取不到套件名稱或簽章時同樣不可。
class BrowserTrust(private val prefs: SharedPreferences, domain: String, private val pkg: String, private val cert: String) {
  private val usable = domain.isNotBlank() && pkg.isNotEmpty() && cert.isNotEmpty()

  companion object {
    fun prefs(context: Context): SharedPreferences = context.getSharedPreferences("af_trusted_browsers", Context.MODE_PRIVATE)

    // 設定頁：列出信任的套件名稱，或全部清除（清除後下次網站請求會再詢問）。
    fun list(prefs: SharedPreferences): List<String> = prefs.all.keys.filter { it.isNotEmpty() }.sorted()

    fun clear(prefs: SharedPreferences): Boolean = prefs.edit().clear().commit()
  }

  fun trusted(): Boolean = usable && prefs.getString(pkg, null) == cert

  fun add(): Boolean = usable && prefs.edit().putString(pkg, cert).commit()
}

// One controlled write for linking the selected record after the user unlocks a
// profile in the autofill window. The grant binds the profile and the exact
// ciphertext digest that was opened, and is consumed by any replace attempt.
internal class AutofillWriteGuard {
  private var name: String? = null
  private var expected: String? = null
  private var armed = false

  @Synchronized
  fun begin(name: String, expected: String): Boolean {
    if (armed || !VaultFiles.safeName(name) || !expected.matches(Regex("[0-9a-f]{64}"))) return false
    armed = true
    this.name = name
    this.expected = expected
    return true
  }

  @Synchronized
  fun consume(name: String, expected: String): Boolean {
    val ok = this.name == name && this.expected == expected
    this.name = null
    this.expected = null
    return ok
  }
}

@RequiresApi(Build.VERSION_CODES.O)
class PwAF(private val act: AutofillAuthActivity, private val reqJson: String, private val browsers: BrowserTrust) :
  AutofillVault(act.dataDir, 64L * 1024 * 1024) {
  private val writeGuard = AutofillWriteGuard()
  @JavascriptInterface
  fun request(): String = reqJson

  @JavascriptInterface
  fun trusted(): Boolean = browsers.trusted()

  @JavascriptInterface
  fun trust(): Boolean = browsers.add()

  @JavascriptInterface
  fun beginWrite(name: String, expected: String): Boolean = writeGuard.begin(name, expected)

  @JavascriptInterface
  fun replace(name: String, expected: String, ciphertext: String, meta: String): String {
    if (!writeGuard.consume(name, expected)) return "expired"
    if (ciphertext.length > 90_000_000 || meta.length > 65536) return "error"
    return runCatching {
      org.json.JSONObject(meta)
      val bytes = Base64.decode(ciphertext, Base64.NO_WRAP)
      check(bytes.size >= 48 && VaultFiles.usable(bytes))
      val tmp = File.createTempFile("save-", ".tmp", vault)
      try {
        tmp.writeBytes(bytes)
        check(tmp.readBytes().contentEquals(bytes))
        VaultFiles.change(vault, name, expected, tmp).also {
          if (it == "ok") act.runOnUiThread { WebsiteSave.onSaved?.invoke(name, ciphertext, meta) }
        }
      } finally { tmp.delete() }
    }.getOrDefault("error")
  }

  @JavascriptInterface
  fun notice(message: String) {
    act.runOnUiThread { Toast.makeText(act.applicationContext, message, Toast.LENGTH_LONG).show() }
  }

  @JavascriptInterface
  fun fill(user: String, pass: String) {
    act.runOnUiThread { act.deliver(user, pass) }
  }

  @JavascriptInterface
  fun cancel() {
    act.runOnUiThread { act.cancelFlow() }
  }

  // 記住上次選擇的密碼庫：只改 settings.json 的 last（主程式解鎖時也寫同一欄位），
  // 下次叫出浮動選單直接預選該庫。設定檔不存在或設定檔內容損毀時不寫入，避免覆蓋既有設定。
  @JavascriptInterface
  fun remember(name: String): Boolean {
    if (!VaultFiles.safeName(name)) return false
    return runCatching {
      synchronized(rememberLock) {
        if (!File(File(act.dataDir, "vault"), "$name.bin").isFile) return false
        val file = File(act.dataDir, "settings.json")
        val json = if (file.isFile && file.length() > 0) JSONObject(file.readText()) else JSONObject()
        if (json.optString("last") == name) return true
        json.put("last", name)
        val tmp = File.createTempFile("settings-", ".tmp", act.dataDir)
        try {
          tmp.writeText(json.toString())
          java.io.RandomAccessFile(tmp, "rw").use { it.fd.sync() }
          check(tmp.renameTo(file))
        } finally { tmp.delete() }
        true
      }
    }.getOrDefault(false)
  }

  companion object {
    private val rememberLock = Any()
  }
}
