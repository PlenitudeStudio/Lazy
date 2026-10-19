"use client";

/**
 * Impression / export PDF.
 *
 * Sur téléphone (Safari iOS, Chrome Android), annuler la fenêtre d'impression
 * bloque souvent les appels suivants à `window.print()` jusqu'au rechargement
 * de la page. On imprime donc une copie de la page dans un cadre invisible,
 * recréé à chaque clic : chaque export repart d'une fenêtre neuve.
 */
let frame: HTMLIFrameElement | null = null;

function printPage() {
  frame?.remove();
  frame = null;

  try {
    const body = document.body.cloneNode(true) as HTMLElement;
    body.querySelectorAll("script, noscript, iframe, template").forEach((node) => node.remove());
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((node) => node.outerHTML)
      .join("");

    const iframe = document.createElement("iframe");
    // sans scripts : on n'imprime qu'une copie figée de la page
    iframe.setAttribute("sandbox", "allow-same-origin allow-modals");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
    iframe.srcdoc = `<!doctype html><html lang="fr" class="${document.documentElement.className}"><head><meta charset="utf-8"><base href="${location.origin}/"><title>${document.title}</title>${styles}</head><body class="${document.body.className}">${body.innerHTML}</body></html>`;
    iframe.onload = () => {
      const target = iframe.contentWindow;
      if (!target) return window.print();
      target.focus();
      target.print();
    };
    document.body.appendChild(iframe);
    frame = iframe;
  } catch {
    window.print();
  }
}

export function PrintButton({ className = "btn-ghost" }: { className?: string }) {
  return (
    <button type="button" className={`${className} no-print`} onClick={printPage}>
      Imprimer / PDF
    </button>
  );
}
