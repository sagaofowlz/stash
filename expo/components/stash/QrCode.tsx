import { useMemo } from "react";
import Svg, { Path, Rect } from "react-native-svg";

import { qrMatrix } from "@/lib/qr";

/** A QR code drawn dark on white whatever the theme, so every phone camera can read it. */
export function QrCode({ value, size }: { value: string; size: number }) {
  const { size: modules, path } = useMemo(() => qrMatrix(value), [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${modules} ${modules}`} accessibilityLabel="QR code for this location">
      <Rect width={modules} height={modules} fill="#ffffff" />
      <Path d={path} fill="#111112" />
    </Svg>
  );
}
