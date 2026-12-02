import { useEffect, useRef, useState } from "react";
import { getGoogleClientId, loginWithGoogle } from "../services/customerAuth.js";

export default function GoogleSignIn({ onSuccess, onError }) {
  const slot = useRef(null);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const [ready, setReady] = useState(false);
  const [missing, setMissing] = useState(false);
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    getGoogleClientId().then((clientId) => {
      if (cancelled) return;
      if (!clientId) {
        setMissing(true);
        return;
      }
      function renderButton() {
        if (!slot.current || !window.google?.accounts?.id) return;
        slot.current.innerHTML = "";
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            const result = await loginWithGoogle(response.credential);
            if (result.ok) onSuccessRef.current?.(result.user);
            else onErrorRef.current?.(result.error);
          },
        });
        window.google.accounts.id.renderButton(slot.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "continue_with",
          width: 320,
          locale: "es",
        });
        setReady(true);
      }
      if (window.google?.accounts?.id) {
        renderButton();
        return;
      }
      const existing = document.querySelector("script[data-google-gsi]");
      if (existing) {
        existing.addEventListener("load", renderButton);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.dataset.googleGsi = "true";
      script.onload = renderButton;
      document.head.appendChild(script);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (missing) {
    return (
      <button
        type="button"
        className="google-fallback-btn"
        onClick={() => onErrorRef.current?.("Google aún no está activo. Regístrate con tu número de teléfono.")}
      >
        <GoogleMark />
        Continuar con Google
      </button>
    );
  }

  return <div className={ready ? "google-signin-slot is-ready" : "google-signin-slot"} ref={slot} />;
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.97 10.71A5.41 5.41 0 0 1 3.69 9c0-.59.1-1.17.28-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.04l3.01-2.33Z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z" />
    </svg>
  );
}
