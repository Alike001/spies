import { ImageResponse } from "next/og";

export const alt = "Spies: every piece a secret, every move a risk";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const slate = ["#242a32", "#303740"];

function PieceMark({ enemy }: { enemy: boolean }) {
  const body = enemy ? "#111a28" : "#e9dfc9";
  const trim = enemy ? "#7596dd" : "#c79e42";
  return <div style={{ width: 38, height: 48, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end" }}>
    <div style={{ width: 19, height: 19, borderRadius: 18, background: body, border: `2px solid ${trim}` }} />
    <div style={{ width: 30, height: 22, marginTop: -3, borderRadius: "13px 13px 5px 5px", background: body, border: `2px solid ${trim}` }} />
    <div style={{ width: 36, height: 5, borderRadius: 5, marginTop: -1, background: trim }} />
  </div>;
}

export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", boxSizing: "border-box", display: "flex", padding: 56, background: "#0e0e0e", color: "#f5f5f2", fontFamily: "Arial, sans-serif" }}>
      <div style={{ width: 620, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 34, height: 34, border: "4px solid #ffd208", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", color: "#ffd208", fontSize: 23, fontWeight: 900 }}>S</div>
          <span style={{ fontSize: 28, fontWeight: 900, letterSpacing: -1 }}>SPIES</span>
          <span style={{ marginLeft: 10, fontSize: 14, fontWeight: 700, color: "#c5ad71", letterSpacing: 2 }}>ON SEPOLIA</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 70, lineHeight: 0.99, letterSpacing: -4, fontWeight: 900 }}>
          <span>Every piece</span>
          <span>a secret.</span>
          <span style={{ color: "#ffd208" }}>Every move</span>
          <span>a risk.</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <span style={{ fontSize: 19, color: "#c8c9c5" }}>A hidden-rank strategy game. The blockchain is the referee.</span>
          <span style={{ fontSize: 14, letterSpacing: 1.5, color: "#9ca0a8" }}>SPIES-LIME.VERCEL.APP · POWERED BY ZAMA FHE</span>
        </div>
      </div>
      <div style={{ width: 440, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 420, height: 420, boxSizing: "border-box", display: "flex", flexWrap: "wrap", padding: 8, background: "#171a1f", border: "7px solid #8d6f32", borderRadius: 18, boxShadow: "0 22px 45px #000000" }}>
          {Array.from({ length: 36 }, (_, i) => {
            const enemy = [1, 3, 5, 8, 10].includes(i);
            const mine = [25, 27, 30, 32, 34].includes(i);
            return <div key={i} style={{ width: 64, height: 64, display: "flex", alignItems: "center", justifyContent: "center", background: slate[(Math.floor(i / 6) + i % 6) % 2], border: "1px solid #161a20" }}>
              {enemy || mine ? <PieceMark enemy={enemy} /> : null}
            </div>;
          })}
        </div>
      </div>
    </div>,
    size,
  );
}
