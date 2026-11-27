"use client";

import { useEffect, useRef, useState } from "react";

interface MailerLiteFunction {
  (...args: unknown[]): void;
  q?: unknown[][];
  fn?: unknown;
}

// Public embed configuration supplied by Charlie; no API credentials are used.
const ACCOUNT = "1625320";
const FORM = "odsiFp";
const LOADER_ID = "cruise-aboard-mailerlite";

export function NewsletterForm() {
  const container = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let cancelled = false;
    const mlWindow = window as Window & { ml?: MailerLiteFunction };
    const failed = () => { if (!cancelled) setStatus("error"); };
    const timer = window.setTimeout(failed, 15000);
    const observer = new MutationObserver(() => {
      if (element.querySelector("form")) {
        window.clearTimeout(timer);
        setStatus("ready");
        observer.disconnect();
      }
    });
    observer.observe(element, { childList: true, subtree: true });

    let request: HTMLScriptElement | undefined;
    if (mlWindow.ml?.fn) {
      // The universal loader only scans once. Fetch this form again after
      // client-side navigation using its own JSONP renderer and original slug.
      request = document.createElement("script");
      request.src = `https://assets.mailerlite.com/jsonp/${ACCOUNT}/forms/${FORM}?callback=ml.fn.renderEmbeddedForm`;
      request.async = true;
      request.addEventListener("error", failed);
      document.head.appendChild(request);
    } else if (!document.getElementById(LOADER_ID)) {
      const queue: MailerLiteFunction = (...args: unknown[]) => {
        (queue.q ??= []).push(args);
      };
      mlWindow.ml = mlWindow.ml || queue;
      mlWindow.ml("account", ACCOUNT);
      // This page is for the requested embedded form, not account-wide popups.
      mlWindow.ml("enablePopups", false);
      const script = document.createElement("script");
      script.id = LOADER_ID;
      script.async = true;
      script.src = "https://assets.mailerlite.com/js/universal.js";
      script.addEventListener("error", failed);
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      observer.disconnect();
      window.clearTimeout(timer);
      request?.removeEventListener("error", failed);
      request?.remove();
    };
  }, []);

  return (
    <section aria-label="Newsletter signup" aria-busy={status === "loading"}>
      <div ref={container} className="ml-embedded" data-form={FORM} />
      {status === "loading" && (
        <p role="status" className="py-8 text-center text-muted-foreground">Loading the signup form…</p>
      )}
      {status === "error" && (
        <p role="status" className="py-4 text-center text-muted-foreground">
          The signup form couldn’t load. Please <a href="/newsletter/" className="underline">reload this page</a> or <a href="/contact/" className="underline">contact Charlie</a>.
        </p>
      )}
      <noscript>Please enable JavaScript to use the signup form, or <a href="/contact/">contact Charlie</a>.</noscript>
    </section>
  );
}
