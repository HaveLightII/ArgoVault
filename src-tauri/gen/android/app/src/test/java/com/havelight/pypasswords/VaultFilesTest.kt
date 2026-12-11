package com.havelight.pypasswords

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.io.IOException
import java.security.MessageDigest

class VaultFilesTest {
  @get:Rule val folder = TemporaryFolder()
  private val dir get() = folder.root
  private fun vault(value: Int) = "PWV2".toByteArray() + ByteArray(64) { value.toByte() }
  private fun digest(bytes: ByteArray) =
    MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

  @Test fun stalePopupCannotReplaceOrDeleteANewerEdit() {
    val initial = vault(1)
    val main = File(dir, "profile.bin").apply { writeBytes(initial) }
    val updated = vault(2)
    val edit = File(dir, "edit.tmp").apply { writeBytes(updated) }
    val popup = File(dir, "save.tmp").apply { writeBytes(vault(3)) }
    assertEquals("ok", VaultFiles.change(dir, "profile", digest(initial), edit))
    assertEquals("changed", VaultFiles.change(dir, "profile", digest(initial), popup))
    assertEquals("changed", VaultFiles.change(dir, "profile", digest(initial), null))
    assertArrayEquals(updated, main.readBytes())
    assertArrayEquals(initial, File(dir, "profile.bin.bak").readBytes())
  }

  @Test fun savingFromBackupPreservesTheGoodBackup() {
    val original = vault(1)
    val backup = File(dir, "profile.bin.bak").apply { writeBytes(original) }
    val main = File(dir, "profile.bin").apply { writeText("truncated") }
    val updated = vault(2)
    val popup = File(dir, "save.tmp").apply { writeBytes(updated) }
    assertEquals("ok", VaultFiles.change(dir, "profile", digest(original), popup))
    assertArrayEquals(original, backup.readBytes())
    assertArrayEquals(updated, main.readBytes())
    assertEquals("ok", VaultFiles.change(dir, "profile", digest(updated), null))
    assertEquals("changed", VaultFiles.change(dir, "profile", digest(updated), popup))
  }

  @Test fun missingStagedFileChangesNothing() {
    val initial = vault(1)
    val main = File(dir, "profile.bin").apply { writeBytes(initial) }
    val backup = File(dir, "profile.bin.bak").apply { writeBytes(vault(0)) }
    assertThrows(IOException::class.java) {
      VaultFiles.change(dir, "profile", digest(initial), File(dir, "gone.tmp"))
    }
    assertArrayEquals(initial, main.readBytes())
    assertArrayEquals(vault(0), backup.readBytes())
    assertEquals(setOf("profile.bin", "profile.bin.bak"), dir.list()!!.toSet())
  }

  @Test fun replaceLeavesNoTemporaryFiles() {
    val initial = vault(1)
    File(dir, "profile.bin").writeBytes(initial)
    val edit = File(dir, "edit.tmp").apply { writeBytes(vault(2)) }
    assertEquals("ok", VaultFiles.change(dir, "profile", digest(initial), edit))
    assertEquals(setOf("profile.bin", "profile.bin.bak"), dir.list()!!.toSet())
  }
}
