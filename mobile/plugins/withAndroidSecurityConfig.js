const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('@expo/config-plugins');

const RELEASE_MANIFEST_XML = `<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">
  <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" tools:node="remove"/>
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

/**
 * Ensures release Android hardening (SYSTEM_ALERT_WINDOW removal, zero-cleartext SPKI pinning,
 * and R8 obfuscation rules) persists across \`expo prebuild --clean\`.
 */
module.exports = function withAndroidSecurityConfig(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const appDir = path.join(modConfig.modRequest.platformProjectRoot, 'app');
      const appSrcRelease = path.join(appDir, 'src', 'release');
      const xmlDir = path.join(appSrcRelease, 'res', 'xml');

      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(path.join(appSrcRelease, 'AndroidManifest.xml'), RELEASE_MANIFEST_XML);
      fs.writeFileSync(
        path.join(xmlDir, 'network_security_config.xml'),
        RELEASE_NETWORK_SECURITY_CONFIG_XML
      );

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
