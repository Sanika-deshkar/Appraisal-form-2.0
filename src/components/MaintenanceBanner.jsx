import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../services/api";

function fmtCountdown(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function showBrowserNotification(title, body, tag) {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission !== "granted") return false;
  try {
    new Notification(title, {
      body,
      tag,
      requireInteraction: true,
    });
    return true;
  } catch {
    return false;
  }
}

export default function MaintenanceBanner() {
  const [status, setStatus] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const [toastOpen, setToastOpen] = useState(false);
  const [notifPerm, setNotifPerm] = useState(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported"
  );

  const syncedAtRef = useRef(Date.now());
  const syncedRemRef = useRef(0);

  const fetchStatus = useCallback(async () => {
    try {
      const data = await api.get("/maintenance/status");
      setStatus(data);
      const rem = data?.is_active ? Math.max(0, Number(data.remaining_seconds || 0)) : 0;
      syncedRemRef.current = rem;
      syncedAtRef.current = Date.now();
      setRemaining(rem);
    } catch {
      // Ignore transient network errors during actual server restart
    }
  }, []);

  // One-time polite desktop notification opt-in on first authenticated user click,
  // so maintenance popups can reach the user even if they switch to another tab or desktop app.
  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "default") return;
    if (localStorage.getItem("pbas_notif_prompted")) return;

    const askOnce = () => {
      const hasSession = Boolean(
        sessionStorage.getItem("token") ||
        sessionStorage.getItem("access_token") ||
        localStorage.getItem("token") ||
        localStorage.getItem("access_token")
      );
      if (!hasSession) return;
      localStorage.setItem("pbas_notif_prompted", "1");
      window.removeEventListener("click", askOnce);
      Notification.requestPermission()
        .then((perm) => setNotifPerm(perm))
        .catch(() => {});
    };

    window.addEventListener("click", askOnce);
    return () => window.removeEventListener("click", askOnce);
  }, []);

  // Poll every 12 seconds + immediately when user switches back to this tab
  useEffect(() => {
    fetchStatus();
    const poll = setInterval(fetchStatus, 12000);
    const onVisible = () => {
      if (document.visibilityState === "visible") fetchStatus();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchStatus]);

  // Smooth 1-second local countdown
  useEffect(() => {
    if (!status?.is_active) {
      setToastOpen(false);
      return;
    }
    const tick = setInterval(() => {
      const elapsed = Math.floor((Date.now() - syncedAtRef.current) / 1000);
      setRemaining(Math.max(0, syncedRemRef.current - elapsed));
    }, 1000);
    return () => clearInterval(tick);
  }, [status?.is_active, status?.alert_id]);

  // Trigger initial OS desktop notification + side-of-window popup when a new alert_id starts
  useEffect(() => {
    if (!status?.is_active || !status?.alert_id) return;
    const seenKey = `pbas_maint_seen_${status.alert_id}`;
    if (!sessionStorage.getItem(seenKey)) {
      sessionStorage.setItem(seenKey, "1");
      setToastOpen(true);

      const minsLeft = Math.max(1, Math.ceil((status.remaining_seconds || 0) / 60));
      const title =
        status.remaining_seconds > 0
          ? `Server Maintenance in ${minsLeft} Min — Save Your Work!`
          : "Server Maintenance Starting Now — Save Your Work!";
      showBrowserNotification(
        title,
        status.message || "The PBAS server will undergo temporary maintenance soon. Please save all your work immediately.",
        `pbas-maint-${status.alert_id}`
      );
    }
  }, [status?.is_active, status?.alert_id, status?.message, status?.remaining_seconds]);

  // Final 2-minute urgent reminder (desktop popup + re-open side toast)
  useEffect(() => {
    if (!status?.is_active || !status?.alert_id) return;
    if ((status.duration_minutes || 10) <= 2) return;
    if (remaining <= 0 || remaining > 120) return;

    const key2m = `pbas_maint_2min_${status.alert_id}`;
    if (!sessionStorage.getItem(key2m)) {
      sessionStorage.setItem(key2m, "1");
      setToastOpen(true);
      showBrowserNotification(
        "Final Warning: Server Maintenance in 2 Minutes!",
        "Please click Save Draft immediately so you do not lose any unsaved appraisal form entries.",
        `pbas-maint-2m-${status.alert_id}`
      );
    }
  }, [status?.is_active, status?.alert_id, status?.duration_minutes, remaining]);

  const handleEnableDesktopAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      if (perm === "granted" && status?.is_active) {
        showBrowserNotification(
          `Desktop Alerts Enabled — Maintenance in ${fmtCountdown(remaining)}`,
          status.message || "Please save all your work before the maintenance countdown ends.",
          `pbas-maint-confirm-${status.alert_id || "active"}`
        );
      }
    } catch {
      // Ignore
    }
  };

  if (!status?.is_active) return null;

  const isUrgent = remaining <= 120;
  const isZero = remaining === 0;
  const tickerText = isZero
    ? `SERVER MAINTENANCE WINDOW REACHED — The server may restart momentarily. Please wait until maintenance completes before submitting.  •  ${status.message}`
    : `SCHEDULED SERVER MAINTENANCE IN ${fmtCountdown(remaining)} — ${status.message} — PLEASE CLICK "SAVE DRAFT" NOW TO PROTECT YOUR WORK`;

  return (
    <>
      <style>{`
        @keyframes pbasMaintMarquee {
          0%   { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        .pbas-maint-marquee-track {
          display: inline-flex;
          white-space: nowrap;
          animation: pbasMaintMarquee 26s linear infinite;
          will-change: transform;
        }
        .pbas-maint-marquee-wrap:hover .pbas-maint-marquee-track {
          animation-play-state: paused;
        }
        @keyframes pbasMaintSlideIn {
          from { opacity: 0; transform: translateX(36px); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>

      {/* Top Sliding Marquee Alert Banner */}
      <div
        role="alert"
        aria-live="assertive"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 9999,
          width: "100%",
          background: isUrgent
            ? "linear-gradient(90deg, #991b1b 0%, #dc2626 50%, #b91c1c 100%)"
            : "linear-gradient(90deg, #92400e 0%, #d97706 50%, #ea580c 100%)",
          color: "#ffffff",
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "9px 14px",
          boxSizing: "border-box",
          boxShadow: "0 4px 16px rgba(0,0,0,0.28)",
          fontFamily: "inherit",
        }}
      >
        {/* Pinned Left Countdown Pill */}
        <div
          style={{
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "4px 10px",
            borderRadius: 999,
            background: "rgba(0,0,0,0.34)",
            border: "1px solid rgba(255,255,255,0.28)",
            fontWeight: 800,
            fontSize: 12.5,
            fontFamily: "monospace",
            letterSpacing: 0.5,
          }}
        >
          <span>{isZero ? "MAINTENANCE NOW" : `⏱ ${fmtCountdown(remaining)}`}</span>
        </div>

        {/* Continuous Sliding Marquee Ticker */}
        <div
          className="pbas-maint-marquee-wrap"
          style={{ flex: 1, overflow: "hidden", position: "relative", minWidth: 0 }}
          title="Hover to pause scrolling message"
        >
          <div className="pbas-maint-marquee-track" style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.2 }}>
            <span style={{ paddingRight: 56 }}>⚠ {tickerText}</span>
            <span style={{ paddingRight: 56 }} aria-hidden="true">⚠ {tickerText}</span>
          </div>
        </div>

        {/* Right Desktop Alert Opt-In Button (only if not yet granted) */}
        {notifPerm === "default" && (
          <button
            type="button"
            onClick={handleEnableDesktopAlerts}
            style={{
              flexShrink: 0,
              padding: "5px 11px",
              borderRadius: 7,
              background: "#ffffff",
              color: isUrgent ? "#991b1b" : "#92400e",
              border: "none",
              fontSize: 11.5,
              fontWeight: 800,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            Enable Desktop Popups
          </button>
        )}
      </div>

      {/* Side-of-Window Floating Popup Alert (in-app fallback & reinforcement) */}
      {toastOpen && (
        <div
          role="alertdialog"
          aria-label="Scheduled Server Maintenance Notice"
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            zIndex: 10000,
            width: "min(380px, 92vw)",
            background: isUrgent ? "#450a0a" : "#451a03",
            color: "#fffbeb",
            border: `2px solid ${isUrgent ? "#ef4444" : "#f59e0b"}`,
            borderRadius: 14,
            padding: "16px 18px",
            boxShadow: "0 18px 44px rgba(0,0,0,0.45)",
            animation: "pbasMaintSlideIn 0.3s ease-out",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 17 }}>⚠️</span>
              <strong style={{ fontSize: 14, color: isUrgent ? "#fca5a5" : "#fde68a" }}>
                {isZero ? "Server Maintenance Starting" : `Server Maintenance in ${fmtCountdown(remaining)}`}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => setToastOpen(false)}
              aria-label="Dismiss popup"
              style={{
                background: "transparent",
                border: "none",
                color: "#fde68a",
                fontSize: 14,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>
          <p style={{ margin: "0 0 12px", fontSize: 12.5, lineHeight: 1.5, color: "#fef3c7" }}>
            {status.message}
          </p>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {notifPerm === "default" ? (
              <button
                type="button"
                onClick={handleEnableDesktopAlerts}
                style={{
                  padding: "6px 11px",
                  borderRadius: 8,
                  background: "rgba(255,255,255,0.14)",
                  border: "1px solid rgba(255,255,255,0.3)",
                  color: "#fff",
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Allow OS Popups
              </button>
            ) : (
              <span style={{ fontSize: 11, color: "#fcd34d" }}>Please save your draft now</span>
            )}
            <button
              type="button"
              onClick={() => setToastOpen(false)}
              style={{
                padding: "6px 14px",
                borderRadius: 8,
                background: isUrgent ? "#ef4444" : "#f59e0b",
                border: "none",
                color: isUrgent ? "#fff" : "#1f2937",
                fontSize: 12,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
