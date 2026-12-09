package com.havelight.pypasswords

import android.content.Intent
import android.content.res.Configuration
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
    // 視窗（Theme.pypasswords.Autofill）與 WebView 皆透明：就地模式只在原畫面上顯示生物辨識、進度與選單，
    // 需要完整畫面時由頁面呼叫 PwAF.opaque()。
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
  private var userId: AutofillId? = null

  @Suppress("DEPRECATION")
  private fun idExtra(name: String): AutofillId? =
    if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(name, AutofillId::class.java)
    else intent.getParcelableExtra<AutofillId>(name)

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    passId = idExtra("passId")
    userId = idExtra("userId")
    if (passId == null) {
      setResult(RESULT_CANCELED)
      finish()
      return
    }
    val req = JSONObject()
      .put("domain", intent.getStringExtra("domain") ?: "")
      .put("scheme", intent.getStringExtra("scheme") ?: "")
      .put("pkg", intent.getStringExtra("pkg") ?: "")
      .put("cert", intent.getStringExtra("cert") ?: "")
      .put("label", intent.getStringExtra("label") ?: "")

    loadWindow { it.addJavascriptInterface(PwAF(this, req.toString()), "PwAF") }
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() { cancelFlow() }
    })
  }

  fun cancelFlow() {
    setResult(RESULT_CANCELED)
    finish()
  }

  // 完整畫面：系統列內縮的區域不在 WebView 內，補上與頁面相同的底色（index.html 的 --bg）。
  fun opaque() {
    val night = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    root.setBackgroundColor(Color.parseColor(if (night) "#0E141A" else "#E8ECEF"))
  }

  fun deliver(user: String, pass: String) {
    val pid = passId ?: return cancelFlow()
    val pres = RemoteViews(packageName, android.R.layout.simple_list_item_1)
    pres.setTextViewText(android.R.id.text1, "ArgoVault")
    val b = Dataset.Builder()
    b.setValue(pid, AutofillValue.forText(pass), pres)
    val uid = userId
    if (uid != null && uid != pid && user.isNotEmpty()) b.setValue(uid, AutofillValue.forText(user), pres)
    setResult(RESULT_OK, Intent().putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, b.build()))
    finish()
  }
}

@RequiresApi(Build.VERSION_CODES.O)
class PwAF(private val act: AutofillAuthActivity, private val reqJson: String) : AutofillVault(act.dataDir, 64L * 1024 * 1024) {
  @JavascriptInterface
  fun request(): String = reqJson

  @JavascriptInterface
  fun fill(user: String, pass: String) {
    act.runOnUiThread { act.deliver(user, pass) }
  }

  @JavascriptInterface
  fun cancel() {
    act.runOnUiThread { act.cancelFlow() }
  }

  @JavascriptInterface
  fun opaque() {
    act.runOnUiThread { act.opaque() }
  }
}
