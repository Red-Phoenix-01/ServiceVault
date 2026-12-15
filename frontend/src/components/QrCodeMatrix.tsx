import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { buildQrMatrix } from "@/src/utils/qrPassport";

/**
 * High-contrast, platform-agnostic QR code matrix renderer with a mandatory quiet zone.
 * Always renders dark modules on a pure white surface for reliable camera scanning.
 */
export function QrCodeMatrix({
  value,
  size = 184,
  quietZoneModules = 4,
}: {
  value: string;
  size?: number;
  quietZoneModules?: number;
}) {
  const matrix = useMemo(() => buildQrMatrix(value), [value]);
  const totalModules = matrix.size + quietZoneModules * 2;
  const moduleSize = Math.max(2, Math.floor(size / totalModules));
  const renderedSize = moduleSize * totalModules;
  const padding = moduleSize * quietZoneModules;

  return (
    <View
      accessibilityLabel={`QR code for ${value}`}
      style={[
        styles.container,
        {
          width: renderedSize,
          height: renderedSize,
          padding,
        },
      ]}
    >
      <View style={{ width: matrix.size * moduleSize, height: matrix.size * moduleSize }}>
        {matrix.modules.map((row, rIdx) => (
          <View key={rIdx} style={{ flexDirection: "row", height: moduleSize }}>
            {row.map((filled, cIdx) => (
              <View
                key={cIdx}
                style={{
                  width: moduleSize,
                  height: moduleSize,
                  backgroundColor: filled ? "#0F172A" : "#FFFFFF",
                }}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
});
