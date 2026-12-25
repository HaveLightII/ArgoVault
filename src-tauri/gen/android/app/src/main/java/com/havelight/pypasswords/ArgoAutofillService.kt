package com.havelight.pypasswords

import android.app.PendingIntent
import android.app.assist.AssistStructure
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.service.autofill.AutofillService
import android.service.autofill.Dataset
import android.service.autofill.FillCallback
import android.service.autofill.FillRequest
import android.service.autofill.FillResponse
import android.service.autofill.SaveCallback
import android.service.autofill.SaveInfo
import android.service.autofill.SaveRequest
import android.text.InputType
import android.view.View
import android.view.autofill.AutofillId
import android.widget.RemoteViews
import androidx.annotation.RequiresApi
import androidx.webkit.WebViewFeature
import java.net.URI
import java.security.MessageDigest
import java.security.SecureRandom

// Registration / change-password classification for generated passwords,
// mirroring the browser extension: targets are the new-password field plus
// its confirmation field (often unmarked), or an unmarked pair. A
// current-password field is never a target, so a sign-in form (current
// only) gets no generate option and a change-password form keeps its
// current password untouched. A single unmarked field is ambiguous and
// gets no option, as do one-time-code fields and more than two targets.
internal fun generateTargetIndexes(kinds: List<String>): List<Int>? {
  if (kinds.isEmpty() || kinds.size > 3 || "otp" in kinds) return null
  val news = kinds.indices.filter { kinds[it] == "new" }
  val currents = kinds.indices.filter { kinds[it] == "current" }
  val plains = kinds.indices.filter { kinds[it] == "plain" }
  val targets = when {
    news.isNotEmpty() -> if (currents.size > 1) return null else (news + plains).sorted()
    // Change-password form with unmarked new/confirmation fields: the
    // marked or current-labelled first field anchors the reading.
    currents.size == 1 && currents[0] == 0 && plains.isNotEmpty() -> plains
    currents.isNotEmpty() -> return null
    plains.size == 2 -> plains
    else -> return null
  }
  return targets.takeIf { it.size in 1..2 }
}

// General fill target on a change-password form: the single current field
// when new/confirmation targets follow it, mirroring the extension. A lone
// current or plain field is the stepped sign-in / verify-current step. A
// registration form (new fields, no current) has no general target, so the
// saved password is never filled into a new-password field. The two
// datasets coexist by focus: general covers the current field, generate
// covers the new fields.
internal fun currentPasswordIndex(kinds: List<String>): Int? {
  if (kinds.isEmpty() || kinds.size > 3 || "otp" in kinds) return null
  val currents = kinds.indices.filter { kinds[it] == "current" }
  if (kinds.size == 1) return if (kinds[0] == "current" || kinds[0] == "plain") 0 else null
  if (currents.size != 1 || currents[0] != 0) return null
  return currents[0].takeIf { generateTargetIndexes(kinds) != null }
}

@RequiresApi(Build.VERSION_CODES.O)
class ArgoAutofillService : AutofillService() {

  private class Field(val node: AssistStructure.ViewNode, val id: AutofillId, val domain: String,
                      val scheme: String, val form: AssistStructure.ViewNode)

  private fun fields(structure: AssistStructure, forFill: Boolean): List<Field> {
    val result = mutableListOf<Field>()
    fun walk(node: AssistStructure.ViewNode, domain: String, scheme: String, form: AssistStructure.ViewNode) {
      if (forFill && (node.visibility != View.VISIBLE || htmlAttr(node, "hidden") != null)) return
      val host = node.webDomain
      val site = host ?: domain
      val protocol = if (host == null) scheme else if (Build.VERSION.SDK_INT >= 28) node.webScheme.orEmpty() else ""
      val group = if (node.htmlInfo?.tag.equals("form", true) || host != null && host != domain) node else form
      val id = node.autofillId
      if (id != null && isInput(node) && (!forFill || isEditable(node))) {
        result.add(Field(node, id, site, protocol, group))
      }
      for (i in 0 until node.childCount) walk(node.getChildAt(i), site, protocol, group)
    }
    for (i in 0 until structure.windowNodeCount) {
      val root = structure.getWindowNodeAt(i).rootViewNode
      walk(root, "", "", root)
    }
    return result
  }

  private fun website(field: Field): String? {
    if (field.domain.isBlank() || field.scheme !in listOf("", "https", "http")) return null
    val url = runCatching { URI("${field.scheme.ifEmpty { "https" }}://${field.domain}") }.getOrNull() ?: return null
    if (url.host == null || url.rawAuthority != field.domain || url.userInfo != null) return null
    return if (field.scheme.isEmpty()) field.domain else url.toString()
  }

  // 簽署憑證 SHA-256（多重簽署時排序後以逗號相接）與顯示名稱；查不到套件時回傳 null。
  @Suppress("DEPRECATION")
  private fun appInfo(pkg: String): Pair<String, String>? = runCatching {
    val signers = if (Build.VERSION.SDK_INT >= 28)
      packageManager.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES).signingInfo?.apkContentsSigners
    else packageManager.getPackageInfo(pkg, PackageManager.GET_SIGNATURES).signatures
    val cert = signers.orEmpty().map { s ->
      MessageDigest.getInstance("SHA-256").digest(s.toByteArray()).joinToString("") { "%02x".format(it) }
    }.sorted().joinToString(",")
    val label = packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString()
    if (cert.isEmpty()) null else Pair(cert, label)
  }.getOrNull()

  private fun autocomplete(n: AssistStructure.ViewNode, hint: String) =
    htmlAttr(n, "autocomplete")?.split(' ')?.any { it.equals(hint, true) } == true

  private fun htmlAttr(n: AssistStructure.ViewNode, name: String): String? =
    n.htmlInfo?.attributes?.firstOrNull { it.first.equals(name, true) }?.second

  private fun isInput(n: AssistStructure.ViewNode): Boolean {
    if (n.autofillType != View.AUTOFILL_TYPE_TEXT) return false
    val tag = n.htmlInfo?.tag
    if (tag != null) return tag.equals("input", true)
    return n.className?.contains("EditText") == true
  }

  private fun isEditable(n: AssistStructure.ViewNode) =
    n.isEnabled && !htmlAttr(n, "type").equals("hidden", true) &&
      htmlAttr(n, "readonly") == null && htmlAttr(n, "disabled") == null

  private fun isPassword(n: AssistStructure.ViewNode): Boolean {
    if (n.autofillHints?.any { it == View.AUTOFILL_HINT_PASSWORD } == true) return true
    if (isNewPassword(n) || autocomplete(n, "current-password")) return true
    val cls = n.inputType and InputType.TYPE_MASK_CLASS
    val v = n.inputType and InputType.TYPE_MASK_VARIATION
    if (cls == InputType.TYPE_CLASS_TEXT &&
      (v == InputType.TYPE_TEXT_VARIATION_PASSWORD || v == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD)) return true
    if (cls == InputType.TYPE_CLASS_NUMBER && v == InputType.TYPE_NUMBER_VARIATION_PASSWORD) return true
    return htmlAttr(n, "type")?.equals("password", true) == true
  }

  // Unmarked change-password fields (Meta Accounts Center) are labelled
  // 目前的密碼 / 新密碼 / 再次輸入新密碼; label wording is only a fallback
  // and current wording wins, mirroring the extension.
  private val currentWords = Regex("目前|現有|舊密碼|原密碼|current|old[-_ ]?password|existing", RegexOption.IGNORE_CASE)
  private val newWords = Regex("新密碼|再次輸入|確認密碼|new[-_ ]?password|confirm|repeat", RegexOption.IGNORE_CASE)

  private fun isNewPassword(n: AssistStructure.ViewNode) =
    autocomplete(n, "new-password") || n.autofillHints?.any { it == "newPassword" } == true ||
      (!isCurrentPassword(n) && labels(n).any(newWords::containsMatchIn))

  private fun isCurrentPassword(n: AssistStructure.ViewNode) =
    autocomplete(n, "current-password") || n.autofillHints?.any { it == "currentPassword" } == true ||
      (!autocomplete(n, "new-password") && labels(n).any(currentWords::containsMatchIn) &&
        labels(n).none(newWords::containsMatchIn))

  private fun isOtp(n: AssistStructure.ViewNode) =
    autocomplete(n, "one-time-code") || n.autofillHints?.any { it == "smsOTP" } == true

  private fun isUserHint(n: AssistStructure.ViewNode): Boolean {
    val h = n.autofillHints
    if (h?.any { it == View.AUTOFILL_HINT_USERNAME || it == View.AUTOFILL_HINT_EMAIL_ADDRESS } == true) return true
    if (autocomplete(n, "username") || autocomplete(n, "email") || htmlAttr(n, "type").equals("email", true)) return true
    val variation = n.inputType and InputType.TYPE_MASK_VARIATION
    return n.inputType and InputType.TYPE_MASK_CLASS == InputType.TYPE_CLASS_TEXT &&
      (variation == InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS || variation == InputType.TYPE_TEXT_VARIATION_WEB_EMAIL_ADDRESS)
  }

  private val userWords = Regex("user|login|e[-_]?mail|account|acct|member|帳號|帐号", RegexOption.IGNORE_CASE)
  private val otherWords = Regex(
    "search|query|otp|captcha|verif|token|coupon|promo|(?:sms|auth|pin|security|totp|2fa|mfa)[-_ ]?code|^(?:q|code)$|搜尋|搜索|驗證|验证",
    RegexOption.IGNORE_CASE)

  private fun labels(n: AssistStructure.ViewNode) = listOfNotNull(
    n.idEntry, htmlAttr(n, "name"), htmlAttr(n, "id"), n.hint, htmlAttr(n, "placeholder"), htmlAttr(n, "aria-label"))

  // 搜尋、驗證碼、數字、網址等欄位：未明確標示為帳號時不可當成帳號欄。
  private fun isOtherField(n: AssistStructure.ViewNode): Boolean {
    val type = htmlAttr(n, "type")
    if (listOf("search", "number", "url", "date").any { it.equals(type, true) }) return true
    if (autocomplete(n, "one-time-code") || htmlAttr(n, "role").equals("searchbox", true)) return true
    val cls = n.inputType and InputType.TYPE_MASK_CLASS
    val v = n.inputType and InputType.TYPE_MASK_VARIATION
    if (cls == InputType.TYPE_CLASS_NUMBER || cls == InputType.TYPE_CLASS_DATETIME) return true
    if (cls == InputType.TYPE_CLASS_TEXT && v in listOf(InputType.TYPE_TEXT_VARIATION_URI, InputType.TYPE_TEXT_VARIATION_FILTER,
        InputType.TYPE_TEXT_VARIATION_POSTAL_ADDRESS, InputType.TYPE_TEXT_VARIATION_SHORT_MESSAGE,
        InputType.TYPE_TEXT_VARIATION_LONG_MESSAGE)) return true
    return labels(n).any(otherWords::containsMatchIn)
  }

  override fun onFillRequest(request: FillRequest, cancel: CancellationSignal, callback: FillCallback) {
    val structure = request.fillContexts.last().structure
    val pkg = structure.activityComponent?.packageName ?: ""
    if (pkg == packageName) {
      callback.onSuccess(null)
      return
    }
    val visible = fields(structure, forFill = true)
    val focused = visible.firstOrNull { it.node.isFocused }
    val form = focused?.let { f -> visible.filter { it.form === f.form } }
    val pw = form?.firstOrNull { isPassword(it.node) } ?: visible.firstOrNull { isPassword(it.node) }
    if (pw == null) {
      callback.onSuccess(null)
      return
    }
    val inputs = visible.filter { it.form === pw.form && it.domain == pw.domain && it.scheme == pw.scheme }
    val candidates = inputs.filter { it.id != pw.id && !isPassword(it.node) }
    // 依序：明確的帳號提示、名稱或說明文字像帳號、密碼欄前最近的一般文字欄。
    val plain = candidates.filter { !isOtherField(it.node) }
    val user = candidates.firstOrNull { isUserHint(it.node) }
      ?: plain.firstOrNull { labels(it.node).any(userWords::containsMatchIn) }
      ?: candidates.takeWhile { inputs.indexOf(it) < inputs.indexOf(pw) }.lastOrNull()?.takeIf { it in plain }

    val passwords = inputs.filter { isPassword(it.node) }
    val kinds = passwords.map {
      when {
        isOtp(it.node) -> "otp"
        isNewPassword(it.node) -> "new"
        isCurrentPassword(it.node) -> "current"
        else -> "plain"
      }
    }
    val generateTargets = generateTargetIndexes(kinds)?.map { passwords[it] }
    // Only offer generating when the focused field is a target (or the
    // username field): a dataset that does not cover the focused field
    // would not be shown reliably, and tapping the new-password field is
    // the explicit gesture on change-password forms.
    val offerGenerate = generateTargets != null &&
      (focused == null || generateTargets.any { it.id == focused.id } ||
        (user != null && focused.id == user.id))

    // 發出請求的 App：App 請求時是登入對象；網站請求時是回報網址的瀏覽器，驗證畫面據此判斷是否為信任的瀏覽器（B1）。
    // 每個 extra 都要設定（即使是空字串）：PendingIntent 可變，fill-in 只能補上原本沒有的 extra。
    val reporter = appInfo(pkg)
    val app = if (pw.domain.isBlank()) reporter else null
    fun authIntent(mode: String, pass: Field, confirm: Field?): Intent {
      val intent = Intent(this, AutofillAuthActivity::class.java)
        .putExtra("domain", pw.domain)
        .putExtra("cert", reporter?.first.orEmpty())
        .putExtra("label", reporter?.second.orEmpty())
        .putExtra("scheme", pw.scheme)
        .putExtra("pkg", pkg)
        .putExtra("mode", mode)
        .putExtra("hasCurrent", "current" in kinds)
        .putExtra("targetCount", if (mode == "generate") generateTargets?.size ?: 0 else 1)
        .putExtra("passId", pass.id)
      if (confirm != null) intent.putExtra("confirmId", confirm.id)
      if (user != null) intent.putExtra("userId", user.id)
      return intent
    }
    val flags = PendingIntent.FLAG_CANCEL_CURRENT or
      (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0)
    val random = SecureRandom()
    fun sender(intent: Intent) = PendingIntent
      .getActivity(this, random.nextInt() and 0x7fffffff, intent, flags)
      .intentSender
    // On a change-password form the general dataset fills only the current
    // field; on a registration form it has no target and is not offered.
    val fillField = currentPasswordIndex(kinds)?.let { passwords[it] }
    val sender = sender(authIntent("fill", fillField ?: pw, null))

    val zh = resources.configuration.locales.get(0).language == "zh"
    val pres = RemoteViews(packageName, R.layout.autofill_item)
    pres.setTextViewText(R.id.afTitle, "ArgoVault")
    val subtitle = when {
      user == null -> if (zh) "解鎖並填入密碼" else "Unlock to fill password"
      zh -> "解鎖並填入帳號密碼"
      else -> "Unlock to fill credentials"
    }
    pres.setTextViewText(R.id.afSub, subtitle)
    val response = FillResponse.Builder()
    if (fillField != null) {
      val ds = Dataset.Builder()
      ds.setValue(fillField.id, null, pres)
      if (user != null) ds.setValue(user.id, null, pres)
      ds.setAuthentication(sender)
      response.addDataset(ds.build())
    }
    if (offerGenerate && generateTargets != null) {
      val genPres = RemoteViews(packageName, R.layout.autofill_item)
      genPres.setTextViewText(R.id.afTitle, "ArgoVault")
      genPres.setTextViewText(R.id.afSub,
        if (zh) "生成亂數密碼並填入" else "Generate and fill a password")
      val genDs = Dataset.Builder()
      for (target in generateTargets) genDs.setValue(target.id, null, genPres)
      genDs.setAuthentication(sender(authIntent("generate", generateTargets[0], generateTargets.getOrNull(1))))
      response.addDataset(genDs.build())
    }
    // Saving after submit keeps working for generated passwords: the save
    // field is the new-password target (also for an unmarked pair, which
    // previously got no SaveInfo at all).
    val saveField = generateTargets?.firstOrNull()
      ?: passwords.firstOrNull { isNewPassword(it.node) } ?: passwords.singleOrNull()
    val url = if (pw.domain.isBlank()) null else saveField?.let { website(it) }
    if (saveField != null && (url != null || app != null) && (focused == null || focused.form === pw.form)
      && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
      val save = SaveInfo.Builder(SaveInfo.SAVE_DATA_TYPE_PASSWORD, arrayOf(saveField.id))
        .setFlags(SaveInfo.FLAG_SAVE_ON_ALL_VIEWS_INVISIBLE)
        .setDescription(
          if (url == null) (if (zh) "App：${app?.second}（$pkg）" else "App: ${app?.second} ($pkg)")
          else if (zh) "請確認 $pkg 提供的網站為 $url" else "Check the website reported by $pkg: $url")
      if (user != null) save.setOptionalIds(arrayOf(user.id))
      response.setSaveInfo(save.build()).setClientState(Bundle().apply {
        putInt("request", request.id)
        putString("url", url)
        putString("cert", app?.first)
        putString("pkg", pkg)
        putParcelable("password", saveField.id)
        putParcelable("user", user?.id)
      })
    }
    callback.onSuccess(runCatching { response.build() }.getOrNull())
  }

  @Suppress("DEPRECATION")
  override fun onSaveRequest(request: SaveRequest, callback: SaveCallback) {
    val state = request.clientState
    val structure = request.fillContexts.lastOrNull { it.requestId == state?.getInt("request") }?.structure
    val pkg = structure?.activityComponent?.packageName
    val url = state?.getString("url")
    val cert = state?.getString("cert")
    if (structure != null && state != null && pkg != null && pkg != packageName && pkg == state.getString("pkg") && (url != null) != (cert != null)) {
      val fields = fields(structure, forFill = false)
      val pw = fields.firstOrNull { it.id == state.getParcelable<AutofillId>("password") }
      val app = if (cert != null) appInfo(pkg) else null
      // 網站：同一網站；App：欄位不屬於任何網頁，且簽章與填入請求時相同。
      fun same(f: Field) = if (cert != null) f.domain.isBlank() && app?.first == cert else website(f) == url
      if (pw != null && isPassword(pw.node) && same(pw)) {
        fun value(field: Field?) = field?.node?.autofillValue?.takeIf { it.isText }?.textValue?.toString().orEmpty()
        val password = value(pw)
        if (password.isNotEmpty()) {
          val user = fields.firstOrNull { it.id == state.getParcelable<AutofillId>("user") && it.form === pw.form && same(it) }
          val intent = WebsiteSave.stage(this, url.orEmpty(), pkg, value(user), password, cert.orEmpty(), app?.second.orEmpty())
          // App 登入後常直接結束畫面；系統是透過該畫面啟動 IntentSender，畫面已結束時會無聲失敗（Android 14 模擬器實測），故 App 來源由服務直接啟動。
          if (cert == null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_ONE_SHOT or PendingIntent.FLAG_CANCEL_CURRENT
            callback.onSuccess(PendingIntent.getActivity(this, 0, intent, flags).intentSender)
          } else {
            startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_MULTIPLE_TASK))
            callback.onSuccess()
          }
          return
        }
      }
    }
    val zh = resources.configuration.locales.get(0).language == "zh"
    callback.onFailure(if (zh) "無法讀取登入資料，請重新提交。" else "Could not read this login. Submit the form again.")
  }
}
