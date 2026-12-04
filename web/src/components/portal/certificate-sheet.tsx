"use client";

import { forwardRef, useEffect, useState } from "react";

/**
 * The certificate itself (Dec 4 redesign): ivory paper, a fine double frame with gold corner marks, a faint
 * logo watermark, a serif title, the name in deep red italic, and a footer with the signature, a gold seal and
 * the date, ID and QR code to verify it. Always in English, like the official page served by Laravel
 * (backend/resources/views/certificates/show.blade.php, same design). A4 landscape; every size is in
 * container units so it scales with its width, and downloadCertificate() saves exactly what is on screen.
 */

const GOLD = "#a8823a";
const INK = "#191714";
const RED = "#8f1a20";
const MUTED = "#6b665e";

export type SheetProps = { name: string; course: string; batch: string | null; issuedAt: string; code: string; verifyUrl: string };

export const CertificateSheet = forwardRef<HTMLDivElement, SheetProps & { id?: string; className?: string }>(function CertificateSheet(
  { name, course, batch, issuedAt, code, verifyUrl, id, className },
  ref,
) {
  const issued = new Date(issuedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  const qr = useQr(verifyUrl);
  // Long names step down so they always fit on one line.
  const nameSize = name.length > 30 ? 3.6 : name.length > 22 ? 4.4 : 5.4;
  const serif = { fontFamily: "var(--font-instrument), Georgia, 'Times New Roman', serif" } as const;

  return (
    <div
      ref={ref}
      id={id}
      aria-label={`Certificate of completion: ${name}, ${course}`}
      className={`rb-cert rb-brand-red relative aspect-[297/210] w-full overflow-hidden bg-[#fbf8f2] [container-type:inline-size] ${className ?? ""}`}
      style={{ color: INK, fontFamily: "var(--font-inter), system-ui, sans-serif", backgroundImage: "radial-gradient(ellipse at center, #fffdf8 0%, #fbf8f2 55%, #f3ede2 100%)" }}
    >
      {/* Watermark */}
      {/* eslint-disable-next-line @next/next/no-img-element -- plain img so the download copies it exactly */}
      <img src="/brand/redbean-mark.png" alt="" aria-hidden className="pointer-events-none absolute left-1/2 top-[52%] w-[34cqw] -translate-x-1/2 -translate-y-1/2 opacity-[0.035]" />

      {/* Frame: a dark outer line, a gold inner line and gold corner marks */}
      <div className="absolute inset-[1.7cqw]" style={{ border: `0.14cqw solid ${INK}` }} />
      <div className="absolute inset-[2.5cqw]" style={{ border: `0.07cqw solid ${GOLD}` }} />
      {(["left-[2.5cqw] top-[2.5cqw]", "right-[2.5cqw] top-[2.5cqw]", "bottom-[2.5cqw] left-[2.5cqw]", "bottom-[2.5cqw] right-[2.5cqw]"] as const).map((pos) => (
        <span key={pos} aria-hidden className={`absolute size-[1.1cqw] -translate-x-0 ${pos}`}>
          <span className="absolute left-1/2 top-1/2 size-[0.9cqw] -translate-x-1/2 -translate-y-1/2 rotate-45" style={{ background: GOLD }} />
        </span>
      ))}
      {/* Thin brand-red rule along the top inside edge */}
      <div className="absolute left-1/2 top-[2.5cqw] h-[0.35cqw] w-[16cqw] -translate-x-1/2" style={{ background: RED }} />

      <div className="absolute inset-[4.6cqw_7.5cqw_4cqw] flex flex-col items-center text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- plain img so the download copies it exactly */}
        <img src="/brand/redbean-logo.png" alt="Red Bean Hospitality" className="w-[8.6cqw]" />
        <div className="mt-[1.2cqw] font-semibold uppercase" style={{ color: GOLD, fontSize: "1cqw", letterSpacing: "0.45cqw" }}>
          Kitchen Auto Pilot · Red Bean Hospitality
        </div>

        <div className="mt-[0.9cqw] leading-none" style={{ ...serif, fontSize: "6.2cqw" }}>
          Certificate
        </div>
        <div className="mt-[0.5cqw] font-medium uppercase" style={{ color: MUTED, fontSize: "1.2cqw", letterSpacing: "0.75cqw" }}>
          of Completion
        </div>
        <Divider />

        <div className="mt-[1.4cqw]" style={{ color: MUTED, fontSize: "1.4cqw" }}>
          This certificate is proudly presented to
        </div>
        <div className="mt-[0.5cqw] whitespace-nowrap italic leading-[1.15]" style={{ ...serif, color: RED, fontSize: `${nameSize}cqw` }}>
          {name}
        </div>
        <div className="mt-[0.6cqw] h-[0.08cqw] w-[42cqw]" style={{ background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)` }} />

        <div className="mt-[1.3cqw]" style={{ color: MUTED, fontSize: "1.4cqw" }}>
          for successfully completing the course
        </div>
        <div className="mt-[0.4cqw] font-semibold" style={{ fontSize: "2.3cqw", letterSpacing: "-0.02cqw" }}>
          {course}
        </div>
        {batch && (
          <div className="mt-[0.3cqw]" style={{ color: MUTED, fontSize: "1.2cqw" }}>
            {batch}
          </div>
        )}

        {/* Footer: signature · seal · date, ID and QR */}
        <div className="mt-auto grid w-full grid-cols-[1fr_auto_1fr] items-end gap-[3cqw]">
          <div className="text-center">
            <div className="italic leading-none" style={{ ...serif, fontSize: "2.6cqw" }}>
              Bobby Singh
            </div>
            <div className="mx-auto mt-[0.6cqw] h-[0.08cqw] w-[20cqw]" style={{ background: INK }} />
            <div className="mt-[0.6cqw] font-semibold" style={{ fontSize: "1.15cqw" }}>
              Bobby Singh
            </div>
            <div style={{ color: MUTED, fontSize: "1cqw" }}>Managing Director, Red Bean Hospitality</div>
          </div>

          <Seal />

          <div className="flex items-end justify-center gap-[1.4cqw] text-left">
            <dl className="space-y-[0.7cqw]" style={{ fontSize: "1cqw" }}>
              <div>
                <dt className="uppercase" style={{ color: MUTED, letterSpacing: "0.15cqw", fontSize: "0.85cqw" }}>
                  Date of issue
                </dt>
                <dd className="font-semibold" style={{ fontSize: "1.2cqw" }}>
                  {issued}
                </dd>
              </div>
              <div>
                <dt className="uppercase" style={{ color: MUTED, letterSpacing: "0.15cqw", fontSize: "0.85cqw" }}>
                  Certificate ID
                </dt>
                <dd className="font-semibold" style={{ fontSize: "1.2cqw", fontFamily: "var(--font-geist-mono), ui-monospace, monospace" }}>
                  {code}
                </dd>
              </div>
            </dl>
            <div className="text-center">
              <div className="size-[7.4cqw] bg-white p-[0.4cqw]" style={{ outline: `0.07cqw solid ${GOLD}` }} dangerouslySetInnerHTML={qr ? { __html: qr } : undefined} />
              <div className="mt-[0.4cqw] uppercase" style={{ color: MUTED, fontSize: "0.75cqw", letterSpacing: "0.12cqw" }}>
                Scan to verify
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

function Divider() {
  return (
    <div className="mt-[1cqw] flex items-center gap-[0.8cqw]" aria-hidden>
      <span className="h-[0.07cqw] w-[8cqw]" style={{ background: `linear-gradient(90deg, transparent, ${GOLD})` }} />
      <span className="size-[0.7cqw] rotate-45" style={{ background: GOLD }} />
      <span className="h-[0.07cqw] w-[8cqw]" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
    </div>
  );
}

/** Gold rosette seal with two ribbon tails. */
function Seal() {
  const teeth = 36;
  const pts = Array.from({ length: teeth * 2 }, (_, i) => {
    const r = i % 2 === 0 ? 50 : 46;
    const a = (Math.PI * 2 * i) / (teeth * 2) - Math.PI / 2;
    return `${(60 + r * Math.cos(a)).toFixed(2)},${(55 + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 120 150" className="w-[10.5cqw]" aria-hidden>
      <defs>
        <linearGradient id="seal-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d9b866" />
          <stop offset="0.5" stopColor="#b48a3c" />
          <stop offset="1" stopColor="#8a6524" />
        </linearGradient>
      </defs>
      <path d="M38 88 L26 146 L42 136 L52 150 L60 96 Z" fill={RED} />
      <path d="M82 88 L94 146 L78 136 L68 150 L60 96 Z" fill="#6f1418" />
      <polygon points={pts} fill="url(#seal-gold)" />
      <circle cx="60" cy="55" r="39" fill="none" stroke="#fff6dc" strokeOpacity="0.7" strokeWidth="1.2" />
      <circle cx="60" cy="55" r="34" fill="none" stroke="#fff6dc" strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="1.5 2.5" />
      <text x="60" y="51" textAnchor="middle" fill="#fffaf0" fontFamily="Georgia, serif" fontSize="20" fontWeight="700" letterSpacing="1">
        KAP
      </text>
      <text x="60" y="66" textAnchor="middle" fill="#fffaf0" fontFamily="Arial, sans-serif" fontSize="7" fontWeight="700" letterSpacing="2">
        CERTIFIED
      </text>
    </svg>
  );
}

/** QR code for the verify link, as SVG markup from the qrcode package (trusted, made here). */
function useQr(url: string) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    import("qrcode").then((QR) =>
      QR.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: INK, light: "#ffffff" } }).then((s) => {
        if (live) setSvg(s.replace("<svg ", '<svg width="100%" height="100%" '));
      }),
    );
    return () => {
      live = false;
    };
  }, [url]);
  return svg;
}

/**
 * Saves the certificate exactly as it is drawn on screen: a sharp A4 picture (3508 px wide = 300 dpi) as a
 * PDF page or a PNG file. Libraries load only when the student presses Download.
 */
export async function downloadCertificate(el: HTMLElement, fileName: string, kind: "pdf" | "png") {
  const { toJpeg, toPng } = await import("html-to-image");
  const width = 3508;
  const opts = { pixelRatio: width / el.offsetWidth, cacheBust: true, backgroundColor: "#fbf8f2", style: { borderRadius: "0", boxShadow: "none" } };
  if (kind === "png") {
    const url = await toPng(el, opts);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName}.png`;
    a.click();
    return;
  }
  const [url, { jsPDF }] = await Promise.all([toJpeg(el, { ...opts, quality: 0.95 }), import("jspdf")]);
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  pdf.addImage(url, "JPEG", 0, 0, 297, 210);
  pdf.setProperties({ title: fileName, author: "Red Bean Hospitality", subject: "Certificate of completion" });
  pdf.save(`${fileName}.pdf`);
}
