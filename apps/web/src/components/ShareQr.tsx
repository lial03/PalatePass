"use client";

import { Check, Download, Link2, Share2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { useClientValue } from "../lib/use-client-value";

const QRCodeCanvas = dynamic(
  () => import("qrcode.react").then((mod) => mod.QRCodeCanvas),
  {
    ssr: false,
    loading: () => <div className="h-[168px] w-[168px] animate-pulse rounded-xl bg-surface-strong" />,
  },
);

type ShareQrProps = {
  title: string;
  description: string;
  path: string;
  /** File name (without extension) used when downloading the QR as PNG. */
  downloadName?: string;
  /** Visual variant: "card" is a standalone panel, "plain" sits inside a modal. */
  variant?: "card" | "plain";
};

export function ShareQr({ title, description, path, downloadName = "palatepass-qr", variant = "card" }: ShareQrProps) {
  const [copied, setCopied] = useState(false);
  const qrWrapRef = useRef<HTMLDivElement>(null);
  // Resolved on the client only, so server and client HTML match.
  const origin = useClientValue(() => window.location.origin, "");
  const canNativeShare = useClientValue(() => typeof navigator.share === "function", false);

  const absoluteUrl = origin ? new URL(path, origin).toString() : path;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this link", absoluteUrl);
    }
  }

  async function handleNativeShare() {
    try {
      await navigator.share({ title, text: description, url: absoluteUrl });
    } catch {
      /* user dismissed the share sheet */
    }
  }

  function handleDownload() {
    const canvas = qrWrapRef.current?.querySelector("canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${downloadName}.png`;
    a.click();
  }

  const shell =
    variant === "card"
      ? "rounded-card border border-border bg-surface p-6 shadow-sm"
      : "";

  return (
    <div className={shell}>
      {variant === "card" && (
        <>
          <p className="text-sm font-bold text-foreground">{title}</p>
          <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
        </>
      )}

      <div className={`flex flex-col items-center gap-5 sm:flex-row sm:items-center ${variant === "card" ? "mt-5" : ""}`}>
        <div ref={qrWrapRef} className="shrink-0 rounded-2xl border border-border bg-white p-3 shadow-[0_10px_30px_rgba(70,32,13,0.08)]">
          {origin ? (
            <QRCodeCanvas value={absoluteUrl} size={168} marginSize={1} fgColor="#1c1917" level="M" />
          ) : (
            <div className="h-[168px] w-[168px] animate-pulse rounded-xl bg-surface-strong" />
          )}
        </div>

        <div className="w-full min-w-0 space-y-3 text-sm">
          <div className="truncate rounded-2xl border border-border bg-background px-4 py-3 font-medium text-muted" title={absoluteUrl}>
            {absoluteUrl.replace(/^https?:\/\//, "")}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="focus-gentle inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 font-bold text-white shadow-md shadow-accent/20 transition hover:bg-accent-strong"
            >
              {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
              {copied ? "Copied" : "Copy link"}
            </button>
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="focus-gentle inline-flex items-center gap-2 rounded-full border border-border bg-white px-5 py-2.5 font-bold text-foreground transition hover:border-accent hover:text-accent"
              >
                <Share2 className="h-4 w-4" /> Share
              </button>
            )}
            <button
              type="button"
              onClick={handleDownload}
              disabled={!origin}
              className="focus-gentle inline-flex items-center gap-2 rounded-full border border-border bg-white px-5 py-2.5 font-bold text-foreground transition hover:border-accent hover:text-accent disabled:opacity-40"
            >
              <Download className="h-4 w-4" /> PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
