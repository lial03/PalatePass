import { ImageResponse } from "next/og";

export const alt = "PalatePass: eat where your people eat";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "linear-gradient(135deg, #1c1917 0%, #2a1714 60%, #c0392b 160%)",
          color: "#faf7f2",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              background: "#c0392b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 48,
              fontStyle: "italic",
              fontWeight: 700,
            }}
          >
            P
          </div>
          <div style={{ fontSize: 40, fontWeight: 700 }}>PalatePass</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 96, lineHeight: 1.05, display: "flex", flexWrap: "wrap" }}>
            Eat where your&nbsp;<span style={{ fontStyle: "italic", color: "#f5b7a8" }}>people</span>&nbsp;eat.
          </div>
          <div style={{ fontSize: 32, marginTop: 28, color: "rgba(250,247,242,0.7)", fontFamily: "sans-serif" }}>
            Rate 1 to 10 · Follow trusted palates · Picks that explain themselves
          </div>
        </div>
      </div>
    ),
    size,
  );
}
