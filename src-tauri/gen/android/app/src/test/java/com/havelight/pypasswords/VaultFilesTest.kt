package com.havelight.pypasswords

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assume.assumeFalse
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

  private fun staged(value: Int, file: String = "edit.tmp") = File(dir, file).apply { writeBytes(vault(value)) }
  private fun names() = dir.list()!!.toSet()

  @Test fun corruptMainAndBackupKeepsLatestDamaged() {
    val main = File(dir, "profile.bin").apply { writeText("broken-1") }
    val damaged = File(dir, "profile.bin.damaged")
    assertEquals("ok", VaultFiles.change(dir, "profile", "", staged(1)))
    assertArrayEquals(vault(1), main.readBytes())
    assertEquals("broken-1", damaged.readText())
    assertEquals(setOf("profile.bin", "profile.bin.damaged"), names())

    main.writeText("broken-2")
    val backup = File(dir, "profile.bin.bak").apply { writeText("bad bak") }
    assertEquals("ok", VaultFiles.change(dir, "profile", "", staged(2)))
    assertArrayEquals(vault(2), main.readBytes())
    assertEquals("broken-2", damaged.readText())
    assertEquals("bad bak", backup.readText())
    assertEquals(setOf("profile.bin", "profile.bin.bak", "profile.bin.damaged"), names())

    assertEquals("ok", VaultFiles.change(dir, "profile", digest(vault(2)), staged(3)))
    assertArrayEquals(vault(2), backup.readBytes())
    assertEquals("broken-2", damaged.readText())
  }

  @Test fun corruptMainWithGoodBackupMakesNoDamaged() {
    File(dir, "profile.bin").writeText("broken")
    File(dir, "profile.bin.bak").writeBytes(vault(1))
    assertEquals("ok", VaultFiles.change(dir, "profile", digest(vault(1)), staged(2)))
    assertEquals(setOf("profile.bin", "profile.bin.bak"), names())
  }

  @Test fun mismatchNeverTouchesDamaged() {
    val main = File(dir, "profile.bin").apply { writeText("broken") }
    File(dir, "profile.bin.bak").writeText("bad bak")
    for (exp in listOf(digest(vault(5)), digest("broken".toByteArray()))) {
      assertEquals("changed", VaultFiles.change(dir, "profile", exp, staged(2)))
      assertEquals("changed", VaultFiles.change(dir, "profile", exp, null))
    }
    assertEquals(setOf("profile.bin", "profile.bin.bak", "edit.tmp"), names())

    main.writeBytes(vault(1))
    val damaged = File(dir, "profile.bin.damaged").apply { writeText("old") }
    for (exp in listOf(digest(vault(5)), "")) {
      assertEquals("changed", VaultFiles.change(dir, "profile", exp, staged(2)))
      assertEquals("changed", VaultFiles.change(dir, "profile", exp, null))
    }
    assertArrayEquals(vault(1), main.readBytes())
    assertEquals("old", damaged.readText())
  }

  @Test fun deleteRemovesDamaged() {
    File(dir, "profile.bin").writeText("broken")
    assertEquals("ok", VaultFiles.change(dir, "profile", "", staged(1)))
    assertEquals("ok", VaultFiles.change(dir, "profile", digest(vault(1)), staged(2)))
    assertEquals(setOf("profile.bin", "profile.bin.bak", "profile.bin.damaged"), names())
    assertEquals("ok", VaultFiles.change(dir, "profile", digest(vault(2)), null))
    assertEquals(emptySet<String>(), names())

    File(dir, "profile.bin.damaged").writeText("old")
    File(dir, "profile.bin.bak").writeBytes(vault(1))
    assertEquals("changed", VaultFiles.change(dir, "profile", digest(vault(1)), null))
    assertEquals("ok", VaultFiles.change(dir, "profile", "", null))
    assertEquals(emptySet<String>(), names())

    File(dir, "profile.bin").writeText("broken")
    File(dir, "profile.bin.damaged").writeText("old")
    assertEquals("ok", VaultFiles.change(dir, "profile", "", null))
    assertEquals(emptySet<String>(), names())
  }

  @Test fun deleteStopsBeforeMainWhenDamagedCannotBeRemoved() {
    val main = File(dir, "profile.bin").apply { writeBytes(vault(1)) }
    File(dir, "profile.bin.damaged").mkdir()
    File(dir, "profile.bin.damaged/x").writeText("x")
    assertThrows(IOException::class.java) { VaultFiles.change(dir, "profile", digest(vault(1)), null) }
    assertArrayEquals(vault(1), main.readBytes())
  }

  @Test fun leftoverBackupTmpIsRemoved() {
    File(dir, "profile.bin").writeBytes(vault(1))
    File(dir, "backup-123.tmp").writeBytes(vault(1))
    assertEquals("changed", VaultFiles.change(dir, "profile", digest(vault(9)), null))
    assertEquals(setOf("profile.bin"), names())
  }

  @Test fun onlyStaleSaveTmpIsRemovedAndStagedIsKept() {
    val old = System.currentTimeMillis() - 11 * 60 * 1000L
    File(dir, "profile.bin").writeBytes(vault(1))
    File(dir, "save-111.tmp").apply { writeBytes(vault(7)); setLastModified(old) }
    val fresh = File(dir, "save-222.tmp").apply { writeBytes(vault(8)) }
    val mine = staged(2, "save-333.tmp").apply { setLastModified(old) }
    File(dir, "other.bin.tmp").apply { writeBytes(vault(6)); setLastModified(old) }
    assertEquals("changed", VaultFiles.change(dir, "profile", digest(vault(9)), mine))
    assertEquals(setOf("profile.bin", "save-222.tmp", "save-333.tmp", "other.bin.tmp"), names())
    assertEquals("ok", VaultFiles.change(dir, "profile", digest(vault(1)), mine))
    assertArrayEquals(vault(2), File(dir, "profile.bin").readBytes())
    assertArrayEquals(vault(8), fresh.readBytes())
    assertEquals(setOf("profile.bin", "profile.bin.bak", "save-222.tmp", "other.bin.tmp"), names())
  }

  @Test fun profileTmpFilesAreNotTakenForLeftovers() {
    val old = System.currentTimeMillis() - 11 * 60 * 1000L
    File(dir, "profile.bin").writeBytes(vault(1))
    val kept = listOf("backup-x.0123456789abcdef.bin.tmp", "save-x.0123456789abcdef.bin.tmp")
    for (name in kept + listOf("backup-123.tmp", "backup--45.tmp", "save-678.tmp", "save--9.tmp")) {
      File(dir, name).apply { writeBytes(vault(3)); setLastModified(old) }
    }
    assertEquals("changed", VaultFiles.change(dir, "profile", digest(vault(9)), null))
    assertEquals(setOf("profile.bin") + kept, names())
  }

  @Test fun failedFinalRenameRestoresDamagedMain() {
    val main = File(dir, "profile.bin").apply { writeText("broken") }
    val locked = folder.newFolder("locked")
    val edit = File(locked, "edit.tmp").apply { writeBytes(vault(1)) }
    locked.setWritable(false)
    try {
      assumeFalse(runCatching { File(locked, "probe").createNewFile() }.getOrDefault(false))
      assertThrows(IOException::class.java) { VaultFiles.change(dir, "profile", "", edit) }
    } finally { locked.setWritable(true) }
    assertEquals("broken", main.readText())
    assertEquals(setOf("profile.bin", "locked"), names())
  }

  @Test fun deleteDamagedChecksDigestAndKeepsMain() {
    File(dir, "profile.bin").writeBytes(vault(1))
    val damaged = File(dir, "profile.bin.damaged").apply { writeText("broken") }
    assertEquals("changed", VaultFiles.deleteDamaged(dir, "profile", digest(vault(9))))
    assertEquals("broken", damaged.readText())
    assertEquals("ok", VaultFiles.deleteDamaged(dir, "profile", digest("broken".toByteArray())))
    assertEquals(setOf("profile.bin"), names())
  }

  @Test fun autofillWriteGuardIsOneShotAndBound() {
    val guard = AutofillWriteGuard()
    val expected = "a".repeat(64)
    assertEquals(false, guard.begin("../profile", expected))
    assertEquals(false, guard.begin("profile", "short"))
    assertEquals(true, guard.begin("profile", expected))
    assertEquals(false, guard.consume("other", expected))
    assertEquals(false, guard.consume("profile", expected))
    assertEquals(true, guard.begin("profile", expected))
    assertEquals(true, guard.consume("profile", expected))
    assertEquals(false, guard.consume("profile", expected))
  }
}
