package com.havelight.pypasswords

import android.content.SharedPreferences
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BrowserTrustTest {
  private val prefs = MemPrefs()
  private fun trust(domain: String = "example.com", pkg: String = "com.android.chrome", cert: String = "ab12") =
    BrowserTrust(prefs, domain, pkg, cert)

  @Test fun untrustedUntilAdded() {
    assertFalse(trust().trusted())
    assertTrue(trust().add())
    assertTrue(trust().trusted())
    assertTrue(trust(domain = "other.example").trusted())
  }

  @Test fun packageAndCertMustBothMatch() {
    trust().add()
    assertFalse(trust(cert = "ff00").trusted())
    assertFalse(trust(pkg = "com.evil.browser").trusted())
    assertTrue(trust(cert = "ff00").add())
    assertFalse(trust().trusted())
  }

  @Test fun appRequestsAreNeverTrusted() {
    trust().add()
    assertFalse(trust(domain = "").trusted())
    assertFalse(trust(domain = " ").trusted())
    assertFalse(trust(domain = "", pkg = "com.example.app", cert = "cd34").add())
    assertEquals(setOf("com.android.chrome"), prefs.all.keys)
  }

  @Test fun missingPackageOrCertCannotBeTrusted() {
    assertFalse(trust(cert = "").add())
    assertFalse(trust(pkg = "").add())
    assertTrue(prefs.all.isEmpty())
    prefs.edit().putString("", "").commit()
    assertFalse(trust(pkg = "", cert = "").trusted())
  }

  @Test fun listAndClearAll() {
    assertEquals(emptyList<String>(), BrowserTrust.list(prefs))
    trust(pkg = "org.mozilla.firefox", cert = "cd34").add()
    trust().add()
    prefs.edit().putString("", "").commit()
    assertEquals(listOf("com.android.chrome", "org.mozilla.firefox"), BrowserTrust.list(prefs))
    assertTrue(BrowserTrust.clear(prefs))
    assertEquals(emptyList<String>(), BrowserTrust.list(prefs))
    assertFalse(trust().trusted())
    assertTrue(trust().add())
    assertTrue(trust().trusted())
  }
}

private class MemPrefs : SharedPreferences {
  private val map = HashMap<String, Any?>()

  override fun getAll(): MutableMap<String, *> = HashMap(map)
  override fun getString(key: String?, defValue: String?): String? = map[key] as String? ?: defValue
  override fun getStringSet(key: String?, defValues: MutableSet<String>?): MutableSet<String>? = defValues
  override fun getInt(key: String?, defValue: Int): Int = defValue
  override fun getLong(key: String?, defValue: Long): Long = defValue
  override fun getFloat(key: String?, defValue: Float): Float = defValue
  override fun getBoolean(key: String?, defValue: Boolean): Boolean = defValue
  override fun contains(key: String?): Boolean = map.containsKey(key)
  override fun edit(): SharedPreferences.Editor = Editor()
  override fun registerOnSharedPreferenceChangeListener(l: SharedPreferences.OnSharedPreferenceChangeListener?) {}
  override fun unregisterOnSharedPreferenceChangeListener(l: SharedPreferences.OnSharedPreferenceChangeListener?) {}

  private inner class Editor : SharedPreferences.Editor {
    private val pending = HashMap<String, Any?>()
    private var wipe = false

    override fun putString(key: String?, value: String?): SharedPreferences.Editor { pending[key!!] = value; return this }
    override fun putStringSet(key: String?, values: MutableSet<String>?): SharedPreferences.Editor = this
    override fun putInt(key: String?, value: Int): SharedPreferences.Editor = this
    override fun putLong(key: String?, value: Long): SharedPreferences.Editor = this
    override fun putFloat(key: String?, value: Float): SharedPreferences.Editor = this
    override fun putBoolean(key: String?, value: Boolean): SharedPreferences.Editor = this
    override fun remove(key: String?): SharedPreferences.Editor = this
    override fun clear(): SharedPreferences.Editor { wipe = true; return this }
    override fun commit(): Boolean { if (wipe) map.clear(); map.putAll(pending); return true }
    override fun apply() { commit() }
  }
}
