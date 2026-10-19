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

/** Zone imprimable d'une feuille A4 avec 8 mm de marge, en pixels CSS. */
const PAGE = {
  landscape: { width: mm(297 - 16), height: mm(210 - 16) },
  portrait: { width: mm(210 - 16), height: mm(297 - 16) },
};

function mm(value: number) {
  return Math.floor((value * 96) / 25.4);
}

type Fit = keyof typeof PAGE;

function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function printPage(fit?: Fit) {
  frame?.remove();
  frame = null;

  try {
    const body = document.body.cloneNode(true) as HTMLElement;
    body.querySelectorAll("script, noscript, iframe, template").forEach((node) => node.remove());
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((node) => node.outerHTML)
      .join("");
    const page = fit ? PAGE[fit] : null;
    const pageRule = page ? `<style>@page { size: A4 ${fit}; margin: 8mm; }</style>` : "";

    const iframe = document.createElement("iframe");
    // sans scripts : on n'imprime qu'une copie figée de la page
    iframe.setAttribute("sandbox", "allow-same-origin allow-modals");
    iframe.setAttribute("aria-hidden", "true");
    // le cadre a la largeur de la feuille, pour mesurer la page comme imprimée
    iframe.style.cssText = `position:fixed;left:-20000px;top:0;width:${
      page ? page.width : 1000
    }px;height:10px;border:0;opacity:0;pointer-events:none;`;
    iframe.srcdoc = `<!doctype html><html lang="fr" class="print-frame ${escapeAttr(
      document.documentElement.className,
    )}"><head><meta charset="utf-8"><base href="${location.origin}/"><title>${escapeAttr(
      document.title,
    )}</title>${styles}${pageRule}</head><body class="${escapeAttr(
      document.body.className,
    )}">${body.innerHTML}</body></html>`;

    iframe.onload = () => {
      const target = iframe.contentWindow;
      const doc = iframe.contentDocument;
      if (!target || !doc) return window.print();
      if (page) {
        // réduit l'ensemble pour qu'il tienne sur une seule feuille
        const width = doc.documentElement.scrollWidth;
        const height = doc.body.scrollHeight;
        const scale = Math.min(1, page.width / width, page.height / height) * 0.97;
        if (scale < 0.999) doc.body.style.setProperty("zoom", String(scale));
      }
      target.focus();
      target.print();
    };
    document.body.appendChild(iframe);
    frame = iframe;
  } catch {
    window.print();
  }
}

export function PrintButton({
  className = "btn-ghost",
  fitToPage,
}: {
  className?: string;
  /** Réduit l'impression pour qu'elle tienne sur une seule feuille A4. */
  fitToPage?: Fit;
}) {
  return (
    <button type="button" className={`${className} no-print`} onClick={() => printPage(fitToPage)}>
      Imprimer / PDF
    </button>
  );
}
