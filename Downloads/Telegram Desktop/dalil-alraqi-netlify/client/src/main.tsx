import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

if (!window.location.hash) {
  window.location.hash = "#/";
}

import { applyTheme, isDark } from "./lib/session";
applyTheme(isDark());
import { Component, type ReactNode } from "react";
class Boundary extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() { return { err: true }; }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div dir="rtl" style={{ maxWidth: 420, margin: "80px auto", padding: 16, textAlign: "center", fontFamily: "sans-serif" }}>
        <h2>حدث خطأ غير متوقع</h2>
        <p style={{ lineHeight: 1.8 }}>حدّث الصفحة. إن تكرر الأمر جرّب متصفحاً آخر أو امسح بيانات الموقع من إعدادات المتصفح.</p>
        <button onClick={() => location.reload()} style={{ padding: "8px 20px", fontSize: 16 }}>تحديث الصفحة</button>
      </div>
    );
  }
}
createRoot(document.getElementById("root")!).render(<Boundary><App /></Boundary>);
