package com.havelight.pypasswords

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class GenerateTargetsTest {
  @Test fun registrationNewPlusUnmarkedConfirmation() {
    assertEquals(listOf(0, 1), generateTargetIndexes(listOf("new", "plain")))
    assertEquals(listOf(0, 1), generateTargetIndexes(listOf("new", "new")))
    assertEquals(listOf(0), generateTargetIndexes(listOf("new")))
  }

  @Test fun changePasswordNeverTargetsCurrent() {
    assertEquals(listOf(1, 2), generateTargetIndexes(listOf("current", "new", "plain")))
    assertEquals(listOf(1), generateTargetIndexes(listOf("current", "new")))
  }

  @Test fun signInAndAmbiguousFormsGetNoOption() {
    assertNull(generateTargetIndexes(listOf("current")))
    assertNull(generateTargetIndexes(listOf("plain")))
    assertNull(generateTargetIndexes(emptyList()))
    assertNull(generateTargetIndexes(listOf("new", "otp")))
    assertNull(generateTargetIndexes(listOf("new", "new", "new")))
    assertNull(generateTargetIndexes(listOf("current", "current", "new")))
  }

  @Test fun unmarkedPairIsRegistration() {
    assertEquals(listOf(0, 1), generateTargetIndexes(listOf("plain", "plain")))
  }

  @Test fun changePasswordGeneralFillTargetsCurrentOnly() {
    assertEquals(0, currentPasswordIndex(listOf("current", "new", "plain")))
    assertEquals(0, currentPasswordIndex(listOf("current", "new")))
    assertEquals(0, currentPasswordIndex(listOf("current", "plain", "plain")))
    // Stepped verify-current step (Google) and plain sign-in.
    assertEquals(0, currentPasswordIndex(listOf("current")))
    assertEquals(0, currentPasswordIndex(listOf("plain")))
  }

  @Test fun registrationHasNoGeneralFillTarget() {
    assertNull(currentPasswordIndex(listOf("new", "plain")))
    assertNull(currentPasswordIndex(listOf("new", "new")))
    assertNull(currentPasswordIndex(listOf("new")))
    assertNull(currentPasswordIndex(listOf("plain", "plain")))
    assertNull(currentPasswordIndex(listOf("current", "otp", "new")))
    assertNull(currentPasswordIndex(listOf("new", "current")))
  }
}
