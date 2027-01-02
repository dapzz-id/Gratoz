const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('@expo/config-plugins');

const RELEASE_MANIFEST_XML = `<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">
  <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" tools:node="remove"/>
  <queries>
    <package android:name="com.topjohnwu.magisk"/>
    <package android:name="io.github.vvb2060.magisk"/>
    <package android:name="io.github.huskydg.magisk"/>
    <package android:name="me.weishu.kernelsu"/>
    <package android:name="com.rifsxd.ksunext"/>
    <package android:name="me.bmax.apatch"/>
    <package android:name="eu.chainfire.supersu"/>
    <package android:name="com.noshufou.android.su"/>
    <package android:name="com.noshufou.android.su.elite"/>
    <package android:name="com.koushikdutta.superuser"/>
    <package android:name="com.thirdparty.superuser"/>
    <package android:name="com.kingroot.kinguser"/>
    <package android:name="com.kingo.root"/>
    <package android:name="com.yellowes.su"/>
    <package android:name="de.robv.android.xposed.installer"/>
    <package android:name="org.lsposed.manager"/>
    <package android:name="io.github.lsposed.manager"/>
    <package android:name="com.saurik.substrate"/>
    <package android:name="com.chelpus.lackypatch"/>
  </queries>
</manifest>
`;

const RELEASE_NETWORK_SECURITY_CONFIG_XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <!-- Release builds strictly enforce HTTPS and system-trusted CAs across all hosts (zero cleartext) -->
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>

    <!-- Multi-CA Root SPKI Certificate Pinning for gratoz.com & *.gratoz.com (Cloudflare Universal SSL CA set) -->
    <domain-config cleartextTrafficPermitted="false">
        <domain includeSubdomains="true">gratoz.com</domain>
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
        <pin-set expiration="2028-06-01">
            <!-- Let's Encrypt / ISRG Root X2 (active chain root) & X1 -->
            <pin digest="SHA-256">diGVwiVYbubAI3RW4hB9xU8e/CH2GnkuvVFZE8zmgzI=</pin>
            <pin digest="SHA-256">C5+lpZ7tcVwmwQIMcRtPbsQtWLABXhQzejna0wHFr8M=</pin>
            <!-- Google Trust Services (Cloudflare backup/alternate Universal SSL CA) -->
            <pin digest="SHA-256">hxqRlPTu1bMS/0DITB1SSu0vd4u/8l8TjPgfaAp63Gc=</pin>
            <pin digest="SHA-256">QXnt2YHvdHR3tJYmQIr0Paosp6t/nggsEGD4QJZ3Q0g=</pin>
            <pin digest="SHA-256">mEflZT5enoR1FuXLgYYGqnVEoZvmf9c2bVBpiOjYQ0c=</pin>
            <!-- DigiCert Global Root G2 & G3 -->
            <pin digest="SHA-256">i7WTqTvh0OioIruIfFR4kMPnBqrS2rdiVPl/s2uC/CY=</pin>
            <pin digest="SHA-256">uUwZgwDOxcBXrQcntwu+kYFpkiVkOaezL0WYEZ3anJc=</pin>
            <!-- SSL.com Root ECC & RSA -->
            <pin digest="SHA-256">oyD01TTXvpfBro3QSZc1vIlcMjrdLTiL/M9mLCPX+Zo=</pin>
            <pin digest="SHA-256">0cRTd+vc1hjNFlHcLgLCHXUeWqn80bNDH/bs9qMTSPo=</pin>
        </pin-set>
    </domain-config>
</network-security-config>
`;

const PROGUARD_HARDENING_MARKER = '# GRATOZ R8 Hardening';
const PROGUARD_HARDENING_BLOCK = `
${PROGUARD_HARDENING_MARKER}
-repackageclasses 'o'
-allowaccessmodification
-optimizationpasses 3

-keep class ncs.transkreasi.gratoz.PlayIntegrityPackage { *; }
-keep class ncs.transkreasi.gratoz.GratozCachePackage { *; }
-keep class ncs.transkreasi.gratoz.PlayIntegrityModule {
    public <init>(...);
    @com.facebook.react.bridge.ReactMethod <methods>;
    public java.lang.String getName();
}
-keep class ncs.transkreasi.gratoz.GratozCacheModule {
    public <init>(...);
    @com.facebook.react.bridge.ReactMethod <methods>;
    public java.lang.String getName();
}

-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
    public static int w(...);
}
`;

const DEVICE_SECURITY_GUARD_KT = `package ncs.transkreasi.gratoz

import android.content.Context
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Debug
import android.provider.Settings
import java.io.BufferedReader
import java.io.File
import java.io.FileReader
import java.io.InputStreamReader

object DeviceSecurityGuard {

  private const val EXPECTED_PACKAGE_NAME = "ncs.transkreasi.gratoz"

  enum class BlockReason(val title: String, val message: String) {
    TAMPERED_APP_DETECTED(
      "Keaslian Aplikasi Tidak Valid",
      "Demi keamanan akun dan transaksi Anda, aplikasi GRATOZ mendeteksi modifikasi pada paket aplikasi.\\n\\nSilakan unduh GRATOZ versi resmi hanya dari Google Play Store."
    ),
    ROOT_DETECTED(
      "Perangkat Terdeteksi Root",
      "Demi keamanan akun dan transaksi Anda, aplikasi GRATOZ tidak dapat dibuka pada perangkat yang sedang dalam mode root.\\n\\nSilakan nonaktifkan root terlebih dahulu untuk menggunakan GRATOZ."
    ),
    HOOKING_DETECTED(
      "Modifikasi Aplikasi Terdeteksi",
      "Demi keamanan akun dan transaksi Anda, aplikasi GRATOZ mendeteksi framework modifikasi/debugging aktif (Frida/Xposed/LSPosed) pada perangkat ini.\\n\\nAplikasi tidak dapat dilanjutkan."
    ),
    CLONED_APP_DETECTED(
      "Aplikasi Kloning Tidak Diizinkan",
      "Demi mencegah penyalahgunaan promo, GRATOZ tidak dapat dijalankan di dalam aplikasi kloning atau ruang virtual (Parallel Space, Dual Space, VMOS, dan sejenisnya).\\n\\nSilakan buka GRATOZ langsung dari perangkat utama Anda."
    ),
    EMULATOR_DETECTED(
      "Emulator Tidak Diizinkan",
      "Demi mencegah penyalahgunaan promo dan menjaga keamanan akun, GRATOZ hanya dapat dijalankan pada perangkat Android asli (bukan emulator).\\n\\nSilakan gunakan ponsel Android resmi Anda."
    ),
    DEVELOPER_OPTIONS_ENABLED(
      "Opsi Pengembang Aktif",
      "Demi keamanan akun dan transaksi Anda, aplikasi GRATOZ tidak mengizinkan aplikasi dibuka saat Opsi Pengembang (Developer Options) atau USB Debugging dalam keadaan aktif.\\n\\nSilakan matikan Opsi Pengembang di Pengaturan HP Anda, lalu buka kembali GRATOZ."
    ),
  }

  private val ACTIVE_SU_AND_ROOT_PATHS = arrayOf(
    "/system/bin/su",
    "/system/xbin/su",
    "/sbin/su",
    "/su/bin/su",
    "/vendor/bin/su",
    "/product/bin/su",
    "/system_ext/bin/su",
    "/data/local/su",
    "/data/local/bin/su",
    "/data/local/xbin/su",
    "/apex/com.android.runtime/bin/su",
    "/debug_ramdisk/su",
    "/sbin/.magisk",
    "/data/adb/magisk",
    "/data/adb/ksu",
    "/data/adb/ap",
    "/data/adb/modules",
  )

  private val ROOT_MANAGER_PACKAGES = arrayOf(
    "com.topjohnwu.magisk",
    "io.github.vvb2060.magisk",
    "io.github.huskydg.magisk",
    "me.weishu.kernelsu",
    "com.rifsxd.ksunext",
    "me.bmax.apatch",
    "eu.chainfire.supersu",
    "com.noshufou.android.su",
    "com.noshufou.android.su.elite",
    "com.koushikdutta.superuser",
    "com.thirdparty.superuser",
    "com.kingroot.kinguser",
    "com.kingo.root",
    "com.yellowes.su",
  )

  private val HOOKING_PACKAGES = arrayOf(
    "de.robv.android.xposed.installer",
    "org.lsposed.manager",
    "io.github.lsposed.manager",
    "com.saurik.substrate",
    "com.chelpus.lackypatch",
  )

  private val HOOKING_MAP_MARKERS = arrayOf(
    "frida-agent",
    "frida-gadget",
    "re.frida.server",
    "libxposed",
    "lsposed",
    "edxposed",
    "libsubstrate",
  )

  private val CLONER_PATH_MARKERS = arrayOf(
    "parallel",
    "virtual",
    "dualspace",
    "lbe.",
    "dkplugin",
    "excelliance",
    "multiapp",
    "2face",
    "clone",
    "vmos",
    "x8sandbox",
    "f1vm",
    "ludashi",
    "com.polestar",
    "com.bly.dkplat",
  )

  private val EMULATOR_FILES = arrayOf(
    "/dev/qemu_pipe",
    "/dev/socket/qemud",
    "/dev/socket/genyd",
    "/dev/socket/baseband_genyd",
    "/system/bin/nox-prop",
    "/system/bin/ttVM-prop",
    "/system/bin/microvirt-prop",
    "/system/lib/libc_malloc_debug_qemu.so",
  )

  private val VALID_APP_DATA_REGEX = Regex("^/data/(?:user/\\\\d+|data)/ncs\\\\.transkreasi\\\\.gratoz(?:/|$)")

  fun evaluate(context: Context): BlockReason? {
    if (BuildConfig.DEBUG) return null
    if (isTamperedReleaseBuild(context)) return BlockReason.TAMPERED_APP_DETECTED
    if (isActivelyRooted(context)) return BlockReason.ROOT_DETECTED
    if (isHookingFrameworkActive(context)) return BlockReason.HOOKING_DETECTED
    if (isRunningInsideClonerOrVirtualEnv(context)) return BlockReason.CLONED_APP_DETECTED
    if (isEmulator()) return BlockReason.EMULATOR_DETECTED
    if (isDeveloperToolsEnabled(context)) return BlockReason.DEVELOPER_OPTIONS_ENABLED
    return null
  }

  private fun isTamperedReleaseBuild(context: Context): Boolean {
    if (context.packageName != EXPECTED_PACKAGE_NAME) return true
    return (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
  }

  private fun isRunningInsideClonerOrVirtualEnv(context: Context): Boolean {
    return try {
      val path = context.filesDir.absolutePath
      val lower = path.lowercase()
      if (CLONER_PATH_MARKERS.any { lower.contains(it) }) return true
      !VALID_APP_DATA_REGEX.containsMatchIn(path)
    } catch (_: Throwable) {
      false
    }
  }

  private fun isEmulator(): Boolean {
    val fp = (Build.FINGERPRINT ?: "").lowercase()
    val model = (Build.MODEL ?: "").lowercase()
    val manufacturer = (Build.MANUFACTURER ?: "").lowercase()
    val brand = (Build.BRAND ?: "").lowercase()
    val device = (Build.DEVICE ?: "").lowercase()
    val product = (Build.PRODUCT ?: "").lowercase()
    val hardware = (Build.HARDWARE ?: "").lowercase()
    if (
      fp.startsWith("generic") ||
      fp.startsWith("unknown") ||
      fp.contains("vbox") ||
      (fp.contains("test-keys") && (hardware.contains("goldfish") || hardware.contains("ranchu"))) ||
      model.contains("google_sdk") ||
      model.contains("emulator") ||
      model.contains("android sdk built for") ||
      model.contains("bluestacks") ||
      model.contains("ldplayer") ||
      manufacturer.contains("genymotion") ||
      manufacturer.contains("bluestacks") ||
      hardware.contains("goldfish") ||
      hardware.contains("ranchu") ||
      hardware.contains("vbox86") ||
      hardware.contains("nox") ||
      hardware.contains("ttvm_x86") ||
      product.contains("sdk_gphone") ||
      product.contains("google_sdk") ||
      product.contains("vbox86p") ||
      product.contains("emulator") ||
      product.contains("simulator") ||
      (brand.startsWith("generic") && device.startsWith("generic"))
    ) return true
    for (p in EMULATOR_FILES) {
      try { if (File(p).exists()) return true } catch (_: Throwable) {}
    }
    return false
  }

  private fun isActivelyRooted(context: Context): Boolean {
    if (hasActiveRootBinaryOrPath()) return true
    if (hasWhichSuBinary()) return true
    if (hasAnyPackageInstalled(context, ROOT_MANAGER_PACKAGES)) return true
    if (hasActiveRootMounts()) return true
    return false
  }

  private fun hasActiveRootBinaryOrPath(): Boolean {
    for (p in ACTIVE_SU_AND_ROOT_PATHS) {
      try {
        if (File(p).exists()) return true
      } catch (_: Throwable) {}
    }
    return false
  }

  private fun hasWhichSuBinary(): Boolean {
    var process: Process? = null
    return try {
      process = Runtime.getRuntime().exec(arrayOf("/system/xbin/which", "su"))
      val out = BufferedReader(InputStreamReader(process.inputStream)).use { it.readLine() }
      !out.isNullOrBlank() && File(out.trim()).exists()
    } catch (_: Throwable) {
      false
    } finally {
      try { process?.destroy() } catch (_: Throwable) {}
    }
  }

  private fun hasActiveRootMounts(): Boolean {
    val mountMarkers = arrayOf("magisk", "kernelsu", "apatch", "/sbin/.magisk")
    return try {
      BufferedReader(FileReader("/proc/self/mounts")).use { reader ->
        var line: String? = reader.readLine()
        while (line != null) {
          val lower = line.lowercase()
          if (mountMarkers.any { lower.contains(it) }) return true
          line = reader.readLine()
        }
      }
      false
    } catch (_: Throwable) {
      false
    }
  }

  private fun isHookingFrameworkActive(context: Context): Boolean {
    if (hasAnyPackageInstalled(context, HOOKING_PACKAGES)) return true
    if (hasHookingInProcMaps()) return true
    if (isFridaDefaultPortListening()) return true
    return false
  }

  private fun hasHookingInProcMaps(): Boolean {
    return try {
      BufferedReader(FileReader("/proc/self/maps")).use { reader ->
        var line: String? = reader.readLine()
        while (line != null) {
          val lower = line.lowercase()
          if (HOOKING_MAP_MARKERS.any { lower.contains(it) }) return true
          line = reader.readLine()
        }
      }
      false
    } catch (_: Throwable) {
      false
    }
  }

  private fun isFridaDefaultPortListening(): Boolean {
    for (p in arrayOf("/proc/net/tcp", "/proc/net/tcp6")) {
      try {
        BufferedReader(FileReader(p)).use { reader ->
          var line: String? = reader.readLine()
          while (line != null) {
            val cols = line.trim().split(Regex("\\\\s+"))
            if (cols.size >= 4 && cols[1].uppercase().endsWith(":69A2") && cols[3].uppercase() == "0A") {
              return true
            }
            line = reader.readLine()
          }
        }
      } catch (_: Throwable) {}
    }
    return false
  }

  private fun isDeveloperToolsEnabled(context: Context): Boolean {
    if (Debug.isDebuggerConnected() || Debug.waitingForDebugger()) return true
    val cr = context.contentResolver
    val devEnabled = try { Settings.Global.getInt(cr, Settings.Global.DEVELOPMENT_SETTINGS_ENABLED, 0) != 0 } catch (_: Throwable) { false }
    val adbEnabled = try { Settings.Global.getInt(cr, Settings.Global.ADB_ENABLED, 0) != 0 } catch (_: Throwable) { false }
    val wirelessAdb = try { Settings.Global.getInt(cr, "adb_wifi_enabled", 0) != 0 } catch (_: Throwable) { false }
    return devEnabled || adbEnabled || wirelessAdb
  }

  private fun hasAnyPackageInstalled(context: Context, packages: Array<String>): Boolean {
    val pm = context.packageManager
    for (pkg in packages) {
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          pm.getPackageInfo(pkg, PackageManager.PackageInfoFlags.of(0))
        } else {
          @Suppress("DEPRECATION")
          pm.getPackageInfo(pkg, 0)
        }
        return true
      } catch (_: PackageManager.NameNotFoundException) {
      } catch (_: Throwable) {}
    }
    return false
  }
}
`;

/**
 * Ensures release Android hardening (SYSTEM_ALERT_WINDOW removal, root/hooking package queries,
 * zero-cleartext SPKI pinning, R8 rules, and DeviceSecurityGuard.kt) persists across \`expo prebuild --clean\`.
 */
module.exports = function withAndroidSecurityConfig(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const appDir = path.join(modConfig.modRequest.platformProjectRoot, 'app');
      const appSrcRelease = path.join(appDir, 'src', 'release');
      const xmlDir = path.join(appSrcRelease, 'res', 'xml');
      const javaPkgDir = path.join(appDir, 'src', 'main', 'java', 'ncs', 'transkreasi', 'gratoz');

      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(path.join(appSrcRelease, 'AndroidManifest.xml'), RELEASE_MANIFEST_XML);
      fs.writeFileSync(
        path.join(xmlDir, 'network_security_config.xml'),
        RELEASE_NETWORK_SECURITY_CONFIG_XML
      );

      fs.mkdirSync(javaPkgDir, { recursive: true });
      fs.writeFileSync(path.join(javaPkgDir, 'DeviceSecurityGuard.kt'), DEVICE_SECURITY_GUARD_KT);

      const proguardPath = path.join(appDir, 'proguard-rules.pro');
      if (fs.existsSync(proguardPath)) {
        const existing = fs.readFileSync(proguardPath, 'utf8');
        if (!existing.includes(PROGUARD_HARDENING_MARKER)) {
          fs.writeFileSync(proguardPath, existing.trimEnd() + '\n' + PROGUARD_HARDENING_BLOCK);
        }
      }

      return modConfig;
    },
  ]);
};
