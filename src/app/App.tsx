// bootstrap 단계의 자리표시 화면. editor-canvas 작업에서 실제 편집기로 교체한다.
export default function App() {
  return (
    <main style={{ display: "grid", placeItems: "center", height: "100%", font: "15px system-ui" }}>
      <div>
        <h1 style={{ margin: 0 }}>Archyscape</h1>
        <p>레이어로 쌓아 보는 인프라 아키텍처 · Layered infrastructure architecture</p>
      </div>
    </main>
  );
}
