import { ImageResponse } from "next/og";

/** The app icon (a lime ₹ on near-black), drawn in code so no image files need maintaining. */
export function renderAppIcon(size: number, { maskable = false } = {}) {
  // Maskable icons get cropped to a circle/squircle by Android, so keep the glyph in the safe zone.
  const glyph = Math.round(size * (maskable ? 0.46 : 0.6));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0e0e10",
          borderRadius: maskable ? 0 : size * 0.22,
          color: "#d4ff3f",
          fontSize: glyph,
          fontWeight: 700,
        }}
      >
        ₹
      </div>
    ),
    { width: size, height: size },
  );
}
