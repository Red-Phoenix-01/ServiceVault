import { useRef, useState } from "react";
import { Platform, Text, View, useWindowDimensions } from "react-native";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { api } from "@/src/servicevault";
import type { EquipmentPassportDetail, User } from "@/src/types";
import { normalizePassportQrInput } from "@/src/utils/qrPassport";
import {
  BackTitle,
  Button,
  Card,
  ErrorBanner,
  Field,
  Icon,
  Loading,
  Status,
  useSharedStyles,
} from "@/src/components";
import { type ThemeColors, useTheme, useThemedStyles } from "@/src/theme";

type ScanState = "scanning" | "loading" | "invalid" | "unknown" | "forbidden" | "network_error";

export function QrScannerScreen({
  user,
  onBack,
  onPassportResolved,
}: {
  user: User;
  onBack: () => void;
  onPassportResolved: (passport: EquipmentPassportDetail) => void;
}) {
  const { colors } = useTheme();
  const shared = useSharedStyles();
  const local = useThemedStyles(createLocalStyles);
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const [permission, requestPermission] = useCameraPermissions();
  const [scanState, setScanState] = useState<ScanState>("scanning");
  const [statusMessage, setStatusMessage] = useState("");
  const [lastToken, setLastToken] = useState<string | null>(null);
  const [manualQr, setManualQr] = useState("");

  // Duplicate scan prevention across rapid camera frame callbacks
  const scanLockRef = useRef(false);
  const lastScanRef = useRef<{ value: string; at: number } | null>(null);

  if (user.role === "customer") {
    return (
      <View style={local.page}>
        <BackTitle title="Restricted Area" onBack={onBack} />
        <ErrorBanner message="QR Scanner is restricted to authorized service staff." />
      </View>
    );
  }

  async function resolveToken(rawValue: string) {
    const token = normalizePassportQrInput(rawValue);
    if (!token) {
      setLastToken(null);
      setScanState("invalid");
      setStatusMessage("Invalid QR code. This code is not a ServiceVault Equipment Passport.");
      return;
    }

    setLastToken(token);
    setScanState("loading");
    setStatusMessage("");

    try {
      const res = await api.passportLookup(token);
      setScanState("scanning");
      onPassportResolved(res.passport);
    } catch (err: any) {
      const status = err?.status;
      if (status === 404) {
        setScanState("unknown");
        setStatusMessage(`Unknown QR identity (${token}). No registered equipment matches this code.`);
      } else if (status === 403) {
        setScanState("forbidden");
        setStatusMessage("Access denied. Your role cannot access Equipment Passport records.");
      } else if (status === 400) {
        setScanState("invalid");
        setStatusMessage(err?.message || "Invalid Equipment Passport QR code.");
      } else {
        setScanState("network_error");
        setStatusMessage(err?.message || "Unable to verify QR code. Check your connection and retry.");
      }
    }
  }

  function handleBarcodeScanned(result: BarcodeScanningResult) {
    if (scanLockRef.current || scanState !== "scanning") return;
    const raw = result?.data ? String(result.data) : "";
    if (!raw) return;

    const now = Date.now();
    if (
      lastScanRef.current &&
      lastScanRef.current.value === raw &&
      now - lastScanRef.current.at < 2500
    ) {
      return;
    }

    scanLockRef.current = true;
    lastScanRef.current = { value: raw, at: now };
    void resolveToken(raw);
  }

  function resetScanner() {
    scanLockRef.current = false;
    setScanState("scanning");
    setStatusMessage("");
    setLastToken(null);
  }

  async function retryLastLookup() {
    if (!lastToken) {
      resetScanner();
      return;
    }
    await resolveToken(lastToken);
  }

  function handleManualSubmit() {
    if (!manualQr.trim() || scanState === "loading") return;
    scanLockRef.current = true;
    void resolveToken(manualQr.trim());
  }

  const isWeb = Platform.OS === "web";

  return (
    <View style={local.page}>
      <BackTitle
        title="Staff Equipment QR Scanner"
        copy="Scan a physical Equipment Passport QR label or look up an equipment QR identity."
        onBack={onBack}
      />

      <View style={isDesktop ? local.splitGrid : local.stack}>
        <View style={isDesktop ? { flex: 7, gap: 16 } : local.stack}>
          {isWeb ? (
            <Card accent>
              <View style={local.webNoticeBox}>
                <View style={local.iconCircle}>
                  <Icon name="cellphone-nfc" size={26} color={colors.orange} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={local.cardTitle}>Camera Scanning Unavailable on Web</Text>
                  <Text style={local.cardBody}>
                    Live camera QR scanning runs on iOS and Android via the ServiceVault mobile app. On web, enter or paste the QR Passport ID (for example, SVP-...) below to look up the equipment passport.
                  </Text>
                </View>
              </View>
            </Card>
          ) : !permission ? (
            <Card>
              <Loading label="Checking camera permissions..." />
            </Card>
          ) : !permission.granted ? (
            <Card accent>
              <View style={local.permissionBox}>
                <View style={local.iconCircle}>
                  <Icon name="camera-off-outline" size={26} color={colors.orange} />
                </View>
                <Text style={local.cardTitle}>Camera Permission Required</Text>
                <Text style={local.cardBody}>
                  {permission.canAskAgain
                    ? "ServiceVault needs camera access to scan Equipment Passport QR stickers attached to machinery."
                    : "Camera access was denied. Enable camera permissions for ServiceVault in your device settings, then tap Retry."}
                </Text>
                <View style={local.btnRow}>
                  <Button
                    label={permission.canAskAgain ? "Grant Camera Permission" : "Retry Permission Check"}
                    icon="camera-outline"
                    onPress={() => requestPermission()}
                  />
                </View>
              </View>
            </Card>
          ) : (
            <Card style={{ padding: 0, overflow: "hidden" }}>
              <View style={local.cameraFrameWrap}>
                <CameraView
                  style={local.cameraView}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                  onBarcodeScanned={scanState === "scanning" ? handleBarcodeScanned : undefined}
                />
                <View pointerEvents="none" style={local.overlay}>
                  <View style={local.scanTargetBox}>
                    <View style={[local.corner, local.cornerTL]} />
                    <View style={[local.corner, local.cornerTR]} />
                    <View style={[local.corner, local.cornerBL]} />
                    <View style={[local.corner, local.cornerBR]} />
                  </View>
                  <View style={local.overlayPill}>
                    <Text style={local.overlayText}>
                      {scanState === "loading"
                        ? "Verifying Equipment Passport..."
                        : "Align QR code inside the frame"}
                    </Text>
                  </View>
                </View>
              </View>
            </Card>
          )}

          {scanState === "loading" && (
            <Card>
              <Loading label={`Looking up passport ${lastToken || ""}...`} />
            </Card>
          )}

          {(scanState === "invalid" ||
            scanState === "unknown" ||
            scanState === "forbidden" ||
            scanState === "network_error") && (
            <Card accent>
              <View style={local.rowBetween}>
                <Status
                  label={
                    scanState === "invalid"
                      ? "INVALID QR"
                      : scanState === "unknown"
                        ? "UNKNOWN QR"
                        : scanState === "forbidden"
                          ? "FORBIDDEN"
                          : "NETWORK ERROR"
                  }
                  color={scanState === "unknown" ? colors.yellow : colors.red}
                />
              </View>
              <Text style={[local.cardTitle, { marginTop: 10 }]}>
                {scanState === "invalid"
                  ? "Unrecognized QR Code"
                  : scanState === "unknown"
                    ? "Equipment Not Found"
                    : scanState === "forbidden"
                      ? "Access Restricted"
                      : "Lookup Failed"}
              </Text>
              <Text style={local.cardBody}>{statusMessage}</Text>
              <View style={[local.btnRow, { marginTop: 14 }]}>
                {scanState === "network_error" && lastToken && (
                  <Button label="Retry Lookup" icon="refresh" small onPress={retryLastLookup} />
                )}
                <Button
                  label={isWeb ? "Clear & Retry" : "Scan Again"}
                  icon="qrcode-scan"
                  secondary={scanState === "network_error"}
                  small
                  onPress={resetScanner}
                />
              </View>
            </Card>
          )}
        </View>

        <View style={isDesktop ? { flex: 5, gap: 16 } : local.stack}>
          <Card>
            <Text style={shared.formEyebrow}>MANUAL QR IDENTITY LOOKUP</Text>
            <Text style={[local.cardBody, { marginBottom: 12 }]}>
              Enter the opaque QR Passport ID printed under the sticker (for example, SVP-...) when scanning on web or when a physical label is damaged.
            </Text>
            <Field
              label="QR PASSPORT ID *"
              value={manualQr}
              onChangeText={setManualQr}
              placeholder="SVP-..."
              autoCapitalize="none"
              testID="manual-qr-input"
            />
            <View style={{ marginTop: 6 }}>
              <Button
                label={scanState === "loading" ? "Looking up..." : "Open Equipment Passport"}
                icon="qrcode"
                onPress={handleManualSubmit}
                disabled={scanState === "loading" || !manualQr.trim()}
                testID="manual-qr-submit"
              />
            </View>
          </Card>

          <Card>
            <Text style={shared.formEyebrow}>SCANNER SAFEGUARDS</Text>
            <View style={{ gap: 8 }}>
              <Text style={local.tipLine}>• Staff-only lookup enforced by backend session role.</Text>
              <Text style={local.tipLine}>• QR codes carry opaque IDs only — no database keys or credentials.</Text>
              <Text style={local.tipLine}>• Duplicate frame debouncing prevents repeated API calls.</Text>
            </View>
          </Card>
        </View>
      </View>
    </View>
  );
}

function createLocalStyles(colors: ThemeColors) {
  return {
    page: {
      gap: 16,
      paddingBottom: 28,
    },
    splitGrid: {
      flexDirection: "row" as const,
      gap: 16,
      alignItems: "flex-start" as const,
    },
    stack: {
      gap: 16,
    },
    rowBetween: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
    },
    webNoticeBox: {
      flexDirection: "row" as const,
      gap: 14,
      alignItems: "flex-start" as const,
    },
    permissionBox: {
      alignItems: "center" as const,
      gap: 10,
      paddingVertical: 12,
    },
    iconCircle: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: colors.orangeSoft,
      borderWidth: 1,
      borderColor: colors.orangeBorder,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    cardTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: "800" as const,
    },
    cardBody: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 19,
      marginTop: 4,
    },
    tipLine: {
      color: colors.soft,
      fontSize: 12,
      lineHeight: 18,
    },
    btnRow: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      gap: 10,
    },
    cameraFrameWrap: {
      position: "relative" as const,
      height: 360,
      backgroundColor: "#000000",
    },
    cameraView: {
      flex: 1,
    },
    overlay: {
      position: "absolute" as const,
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      backgroundColor: "rgba(15, 23, 42, 0.28)",
      gap: 18,
    },
    scanTargetBox: {
      width: 220,
      height: 220,
      position: "relative" as const,
    },
    corner: {
      position: "absolute" as const,
      width: 28,
      height: 28,
      borderColor: colors.orange,
    },
    cornerTL: {
      top: 0,
      left: 0,
      borderTopWidth: 4,
      borderLeftWidth: 4,
      borderTopLeftRadius: 8,
    },
    cornerTR: {
      top: 0,
      right: 0,
      borderTopWidth: 4,
      borderRightWidth: 4,
      borderTopRightRadius: 8,
    },
    cornerBL: {
      bottom: 0,
      left: 0,
      borderBottomWidth: 4,
      borderLeftWidth: 4,
      borderBottomLeftRadius: 8,
    },
    cornerBR: {
      bottom: 0,
      right: 0,
      borderBottomWidth: 4,
      borderRightWidth: 4,
      borderBottomRightRadius: 8,
    },
    overlayPill: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: "rgba(15, 23, 42, 0.82)",
      borderWidth: 1,
      borderColor: "rgba(255, 255, 255, 0.16)",
    },
    overlayText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "700" as const,
    },
  };
}
