export interface CaptureElementOptions {
  element: HTMLElement;
  filename: string;
  backgroundColor?: string;
  scale?: number;
  copyToClipboard?: boolean;
}

export interface CaptureElementResult {
  blob: Blob;
  width: number;
  height: number;
  scale: number;
  copiedToClipboard: boolean;
}

const UNSUPPORTED_COLOR_FN_RE = /oklch|oklab|color-mix|\blab\(|\blch\(/i;
const STANDALONE_COLOR_FN_RE = /(?:oklch|oklab|lab|lch)\([^()]*\)/gi;
const GRADIENT_SPACE_RE =
  /\s+in\s+(?:oklab|oklch|srgb|hsl|lab|lch)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?/gi;

// Ultra-HD rasterization limits (safe across modern Chrome/Edge/Firefox, with auto-retry fallback for mobile/Safari)
const DEFAULT_UHD_SCALE = 4;
const MAX_CANVAS_SIDE = 16000;
const MAX_CANVAS_AREA = 220_000_000;

function isInsideHiddenCaptureBranch(el: Element, root: Element): boolean {
  let curr: Element | null = el;
  while (curr && curr !== root) {
    if (
      curr.getAttribute('data-capture-hide') === 'true' ||
      curr.classList?.contains('hidden')
    ) {
      return true;
    }
    curr = curr.parentElement;
  }
  return false;
}

function canvasToLosslessPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    if (!canvas || canvas.width <= 0 || canvas.height <= 0) {
      reject(new Error('Canvas kosong (ukuran 0x0).'));
      return;
    }
    canvas.toBlob(
      (blob) => {
        if (blob && blob.size > 0) {
          resolve(blob);
          return;
        }
        try {
          const dataUrl = canvas.toDataURL('image/png');
          const parts = dataUrl.split(',');
          const bstr = atob(parts[1] || '');
          const u8 = new Uint8Array(bstr.length);
          for (let i = 0; i < bstr.length; i++) {
            u8[i] = bstr.charCodeAt(i);
          }
          const fallbackBlob = new Blob([u8], { type: 'image/png' });
          if (fallbackBlob.size > 0) {
            resolve(fallbackBlob);
          } else {
            reject(new Error('Gagal menghasilkan PNG blob.'));
          }
        } catch (err) {
          reject(err);
        }
      },
      'image/png',
      1.0
    );
  });
}

function triggerPngDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.style.display = 'none';
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * High-clarity Ultra-HD (up to 4x Retina / 6K+) DOM-to-PNG capture helper.
 * - Waits for web fonts & full <img> decoding before rasterizing.
 * - Automatically steps down scale only if browser canvas limits are exceeded.
 * - Prevents overlapping text, truncated words, and sticky header collisions.
 * - Supports lossless PNG clipboard copy & download so shared/copied images never break.
 */
export async function renderElementToUhdPngBlob({
  element,
  backgroundColor = '#0A0E17',
  scale,
}: Omit<CaptureElementOptions, 'filename' | 'copyToClipboard'>): Promise<{
  blob: Blob;
  width: number;
  height: number;
  scale: number;
}> {
  // Yield one frame so any loading state renders immediately at 0ms
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });

  // Ensure web fonts (Plus Jakarta Sans & JetBrains Mono) are fully loaded
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await Promise.race([
      document.fonts.ready.then(() => undefined),
      new Promise<void>((resolve) => setTimeout(resolve, 900)),
    ]).catch(() => undefined);
  }

  // Ensure all visible <img> assets (e.g. HD product photos) are fully decoded before capture
  const visibleImgs = Array.from(element.querySelectorAll<HTMLImageElement>('img')).filter(
    (img) => !isInsideHiddenCaptureBranch(img, element)
  );
  if (visibleImgs.length > 0) {
    await Promise.race([
      Promise.all(
        visibleImgs.map(async (img) => {
          if (!img.complete) {
            await new Promise<void>((res) => {
              img.addEventListener('load', () => res(), { once: true });
              img.addEventListener('error', () => res(), { once: true });
            });
          }
          if (typeof img.decode === 'function') {
            await img.decode().catch(() => undefined);
          }
        })
      ),
      new Promise<void>((resolve) => setTimeout(resolve, 1200)),
    ]);
  }

  const { default: html2canvas } = await import('html2canvas');

  const offscreen = document.createElement('canvas');
  offscreen.width = 1;
  offscreen.height = 1;
  const ctx = offscreen.getContext('2d', { willReadFrequently: true });
  const colorCache = new Map<string, string>();

  const normalizeColor = (cssVal: string): string | null => {
    if (!cssVal || !UNSUPPORTED_COLOR_FN_RE.test(cssVal)) {
      return null;
    }
    const cached = colorCache.get(cssVal);
    if (cached !== undefined) return cached;
    if (!ctx) return null;
    try {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillStyle = cssVal;
      ctx.fillRect(0, 0, 1, 1);
      const data = ctx.getImageData(0, 0, 1, 1).data;
      const a = +(data[3] / 255).toFixed(3);
      const resolved = `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${a})`;
      colorCache.set(cssVal, resolved);
      return resolved;
    } catch {
      return null;
    }
  };

  const sanitizeCssText = (cssText: string): string => {
    if (!cssText || !UNSUPPORTED_COLOR_FN_RE.test(cssText)) return cssText;
    let out = cssText.replace(GRADIENT_SPACE_RE, '');
    out = out.replace(STANDALONE_COLOR_FN_RE, (match) => normalizeColor(match) || match);
    return out;
  };

  // html2canvas parses ownerDocument.documentElement & ownerDocument.body backgroundColor BEFORE onclone
  const docEl = document.documentElement;
  const bodyEl = document.body;
  const prevDocBg = docEl.style.backgroundColor;
  const prevBodyBg = bodyEl.style.backgroundColor;
  const rawDocBg = getComputedStyle(docEl).backgroundColor;
  const rawBodyBg = getComputedStyle(bodyEl).backgroundColor;

  if (UNSUPPORTED_COLOR_FN_RE.test(rawDocBg)) {
    docEl.style.backgroundColor = normalizeColor(rawDocBg) || 'rgba(0, 0, 0, 0)';
  }
  if (UNSUPPORTED_COLOR_FN_RE.test(rawBodyBg)) {
    bodyEl.style.backgroundColor = normalizeColor(rawBodyBg) || backgroundColor;
  }

  // Snapshot live form controls, SVG dimensions, and canvas contents onto temporary markers
  const stampedNodes: HTMLElement[] = [];
  const stampedSvgs: SVGElement[] = [];
  const liveCanvasSnapshots: Array<{ id: string; dataUrl: string }> = [];

  const visibleControls = element.querySelectorAll<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >('input, select, textarea');

  visibleControls.forEach((ctrl) => {
    if (isInsideHiddenCaptureBranch(ctrl, element)) return;
    let displayText = '';
    let isPlaceholder = false;

    if (ctrl instanceof HTMLSelectElement) {
      const opt = ctrl.options[ctrl.selectedIndex];
      displayText = opt ? opt.text : ctrl.value || '';
    } else if (ctrl instanceof HTMLInputElement) {
      if (ctrl.type === 'checkbox' || ctrl.type === 'radio' || ctrl.type === 'hidden') return;
      if (ctrl.value) {
        if (ctrl.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(ctrl.value)) {
          const [y, m, d] = ctrl.value.split('-');
          displayText = `${d}/${m}/${y}`;
        } else {
          displayText = ctrl.value;
        }
      } else {
        displayText = ctrl.placeholder || '';
        isPlaceholder = Boolean(displayText);
      }
    } else if (ctrl instanceof HTMLTextAreaElement) {
      displayText = ctrl.value || ctrl.placeholder || '';
      isPlaceholder = !ctrl.value && Boolean(ctrl.placeholder);
    }

    ctrl.setAttribute('data-cap-val', displayText);
    if (isPlaceholder) {
      ctrl.setAttribute('data-cap-placeholder', '1');
    }
    stampedNodes.push(ctrl);
  });

  // Measure visible scrollboxes (tables / charts) & cramped containers
  let maxInnerScrollWidth = 0;
  let estimatedExpandedHeight = Math.max(element.scrollHeight, element.clientHeight);
  const allInnerBoxes = element.querySelectorAll<HTMLElement>('*');
  allInnerBoxes.forEach((box) => {
    if (isInsideHiddenCaptureBranch(box, element)) return;
    const cs = getComputedStyle(box);
    if (cs.overflowX === 'auto' || cs.overflowX === 'scroll' || box.tagName === 'TABLE') {
      if (box.scrollWidth > maxInnerScrollWidth) {
        maxInnerScrollWidth = box.scrollWidth;
      }
    }
    if (
      (cs.overflowY === 'auto' || cs.overflowY === 'scroll') &&
      box.scrollHeight > box.clientHeight
    ) {
      estimatedExpandedHeight += box.scrollHeight - box.clientHeight;
    }
    if (
      box.scrollHeight > box.clientHeight + 2 &&
      (box.textContent?.trim().length || 0) > 0 &&
      box.tagName !== 'INPUT' &&
      box.tagName !== 'SELECT' &&
      box.tagName !== 'TEXTAREA'
    ) {
      box.setAttribute('data-cap-expand-v', '1');
      stampedNodes.push(box);
    }
  });

  // Stamp explicit rendered dimensions onto live SVGs so vector icons & charts stay razor sharp
  element.querySelectorAll<SVGElement>('svg').forEach((svg) => {
    if (isInsideHiddenCaptureBranch(svg, element)) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      svg.setAttribute('data-cap-w', String(Math.round(rect.width)));
      svg.setAttribute('data-cap-h', String(Math.round(rect.height)));
      stampedSvgs.push(svg);
    }
  });

  // Snapshot any live <canvas> elements
  let canvasSeq = 0;
  element.querySelectorAll<HTMLCanvasElement>('canvas').forEach((cv) => {
    if (isInsideHiddenCaptureBranch(cv, element)) return;
    try {
      const id = `cap-cv-${canvasSeq++}`;
      cv.setAttribute('data-cap-canvas', id);
      liveCanvasSnapshots.push({ id, dataUrl: cv.toDataURL('image/png') });
      stampedNodes.push(cv);
    } catch {
      // Ignore tainted canvas
    }
  });

  const markerAttr = 'data-capture-root';
  element.setAttribute(markerAttr, '1');

  // Force crisp wide desktop layout width (1440px minimum, expanding up to 1920px for wide tables)
  const baseWidth = Math.max(1440, element.scrollWidth, element.clientWidth);
  const captureWidth = Math.min(1920, Math.max(baseWidth, maxInnerScrollWidth + 64));

  // Target Ultra-HD 4x Retina scale (produces 5760px–7680px wide lossless PNG), safely bounded
  const dprBoost = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) * 2 : DEFAULT_UHD_SCALE;
  const desiredScale = scale ?? Math.max(DEFAULT_UHD_SCALE, Math.min(4.5, dprBoost));
  const maxSafeDimScale =
    MAX_CANVAS_SIDE / Math.max(1, estimatedExpandedHeight + 480, captureWidth);
  const maxSafeAreaScale = Math.sqrt(
    MAX_CANVAS_AREA / Math.max(1, captureWidth * (estimatedExpandedHeight + 480))
  );
  const topScale = Math.max(
    1.75,
    Math.min(desiredScale, maxSafeDimScale, maxSafeAreaScale)
  );

  const scaleCandidates = Array.from(
    new Set(
      [
        Number(topScale.toFixed(2)),
        Number(Math.min(topScale, 3.25).toFixed(2)),
        2.5,
        2.0,
        1.5,
      ].filter((s) => s >= 1.5 && s <= topScale + 0.01)
    )
  ).sort((a, b) => b - a);

  const runHtml2CanvasAtScale = (renderScale: number) =>
    html2canvas(element, {
      scale: renderScale,
      useCORS: true,
      allowTaint: false,
      backgroundColor,
      logging: false,
      width: captureWidth,
      windowWidth: Math.max(captureWidth, 1440),
      ignoreElements: (el) =>
        el.getAttribute('data-capture-hide') === 'true' ||
        el.classList?.contains('hidden') === true,
      onclone: (clonedDoc) => {
        // 1. Sanitize inline <style> sheets in clonedDoc so CSS vars/gradients use rgba()
        const styleTags = clonedDoc.querySelectorAll('style');
        styleTags.forEach((tag) => {
          if (tag.textContent && UNSUPPORTED_COLOR_FN_RE.test(tag.textContent)) {
            tag.textContent = sanitizeCssText(tag.textContent);
          }
        });

        const clonedRoot = clonedDoc.querySelector<HTMLElement>(`[${markerAttr}="1"]`);
        if (!clonedRoot) return;

        // Frame clonedRoot cleanly at desktop captureWidth with crisp typography hints
        clonedRoot.style.width = `${captureWidth}px`;
        clonedRoot.style.minWidth = `${captureWidth}px`;
        clonedRoot.style.maxWidth = `${captureWidth}px`;
        clonedRoot.style.padding = '24px';
        clonedRoot.style.backgroundColor = backgroundColor;
        clonedRoot.style.boxSizing = 'border-box';
        clonedRoot.style.justifyContent = 'flex-start';
        clonedRoot.style.height = 'auto';
        clonedRoot.style.textRendering = 'geometricPrecision';
        (
          clonedRoot.style as CSSStyleDeclaration & { webkitFontSmoothing?: string }
        ).webkitFontSmoothing = 'antialiased';

        const win = clonedDoc.defaultView || window;
        const targets: Element[] = [
          clonedDoc.documentElement,
          clonedDoc.body,
          clonedRoot,
          ...Array.from(clonedRoot.querySelectorAll('*')),
        ];

        for (let i = 0; i < targets.length; i++) {
          const el = targets[i] as HTMLElement | SVGElement;
          if (!el || !('style' in el)) continue;
          const cs = win.getComputedStyle(el);

          el.style.transition = 'none';
          el.style.animation = 'none';
          if ('backdropFilter' in el.style) {
            (el.style as CSSStyleDeclaration & { backdropFilter?: string }).backdropFilter = 'none';
          }

          const bgCol = normalizeColor(cs.backgroundColor);
          if (bgCol) el.style.backgroundColor = bgCol;

          const txtCol = normalizeColor(cs.color);
          if (txtCol) el.style.color = txtCol;

          const webkitFill = (cs as CSSStyleDeclaration & { webkitTextFillColor?: string })
            .webkitTextFillColor;
          if (
            webkitFill === 'transparent' ||
            webkitFill === 'rgba(0, 0, 0, 0)' ||
            cs.color === 'rgba(0, 0, 0, 0)'
          ) {
            (
              el.style as CSSStyleDeclaration & { webkitTextFillColor?: string }
            ).webkitTextFillColor = '#FFFFFF';
            el.style.color = '#FFFFFF';
          }

          const bTop = normalizeColor(cs.borderTopColor);
          if (bTop) el.style.borderTopColor = bTop;

          const bRight = normalizeColor(cs.borderRightColor);
          if (bRight) el.style.borderRightColor = bRight;

          const bBottom = normalizeColor(cs.borderBottomColor);
          if (bBottom) el.style.borderBottomColor = bBottom;

          const bLeft = normalizeColor(cs.borderLeftColor);
          if (bLeft) el.style.borderLeftColor = bLeft;

          const decCol = normalizeColor(cs.textDecorationColor);
          if (decCol) {
            el.style.textDecorationColor = decCol;
          } else if (txtCol) {
            el.style.textDecorationColor = txtCol;
          }

          const strokeTextCol = normalizeColor(
            (cs as CSSStyleDeclaration & { webkitTextStrokeColor?: string })
              .webkitTextStrokeColor || ''
          );
          if (strokeTextCol) {
            (
              el.style as CSSStyleDeclaration & { webkitTextStrokeColor?: string }
            ).webkitTextStrokeColor = strokeTextCol;
          }

          if (cs.fill && UNSUPPORTED_COLOR_FN_RE.test(cs.fill)) {
            const fillCol = normalizeColor(cs.fill);
            if (fillCol) el.style.fill = fillCol;
          }

          if (cs.stroke && UNSUPPORTED_COLOR_FN_RE.test(cs.stroke)) {
            const strokeCol = normalizeColor(cs.stroke);
            if (strokeCol) el.style.stroke = strokeCol;
          }

          if (cs.boxShadow && UNSUPPORTED_COLOR_FN_RE.test(cs.boxShadow)) {
            el.style.boxShadow = 'none';
          }

          if (cs.textShadow && UNSUPPORTED_COLOR_FN_RE.test(cs.textShadow)) {
            el.style.textShadow = 'none';
          }

          if (cs.listStyleImage && UNSUPPORTED_COLOR_FN_RE.test(cs.listStyleImage)) {
            el.style.listStyleImage = 'none';
          }

          if (cs.backgroundImage && UNSUPPORTED_COLOR_FN_RE.test(cs.backgroundImage)) {
            const sanitizedBg = sanitizeCssText(cs.backgroundImage);
            el.style.backgroundImage = UNSUPPORTED_COLOR_FN_RE.test(sanitizedBg)
              ? 'none'
              : sanitizedBg;
          }

          if (cs.position === 'sticky') {
            el.style.position = 'static';
            el.style.top = 'auto';
            el.style.bottom = 'auto';
            el.style.zIndex = 'auto';
          }

          if (
            (cs.overflowY === 'auto' || cs.overflowY === 'scroll') &&
            cs.maxHeight &&
            cs.maxHeight !== 'none'
          ) {
            el.style.maxHeight = 'none';
            el.style.overflowY = 'visible';
          }
          if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') {
            el.style.overflowX = 'visible';
          }

          const hasText = (el.textContent?.trim().length || 0) > 0;
          const isTruncatedClass =
            el instanceof HTMLElement &&
            (el.classList.contains('truncate') ||
              el.classList.contains('line-clamp-1') ||
              el.classList.contains('line-clamp-2') ||
              cs.textOverflow === 'ellipsis');

          if (isTruncatedClass && hasText) {
            el.style.textOverflow = 'clip';
            el.style.overflow = 'visible';
            el.style.whiteSpace = 'normal';
            el.style.overflowWrap = 'break-word';
            el.style.maxWidth = 'none';
            (el.style as CSSStyleDeclaration & { webkitLineClamp?: string }).webkitLineClamp =
              'unset';
            if (cs.display === '-webkit-box') {
              el.style.display = 'block';
            }
          }

          if (el instanceof HTMLElement && el.getAttribute('data-cap-expand-v') === '1') {
            el.style.maxHeight = 'none';
            el.style.height = 'auto';
            el.style.overflowY = 'visible';
          }

          const approxH = parseFloat(cs.height) || 0;
          if (
            el instanceof HTMLElement &&
            hasText &&
            approxH > 16 &&
            el.tagName !== 'INPUT' &&
            el.tagName !== 'SELECT' &&
            el.tagName !== 'TEXTAREA' &&
            !el.closest('svg')
          ) {
            if (cs.overflow === 'hidden' || cs.overflowX === 'hidden' || cs.overflowY === 'hidden') {
              el.style.overflow = 'visible';
            }
          }

          const fontSizePx = parseFloat(cs.fontSize) || 12;
          if (hasText && fontSizePx <= 12 && el.tagName !== 'svg') {
            const lh = parseFloat(cs.lineHeight);
            if (!Number.isFinite(lh) || lh < fontSizePx * 1.35) {
              el.style.lineHeight = '1.38';
            }
          }
        }

        clonedRoot.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
          img.style.imageRendering = 'auto';
        });

        clonedRoot.querySelectorAll<HTMLTableElement>('table').forEach((table) => {
          table.style.width = '100%';
          table.style.tableLayout = 'auto';
          table.style.borderCollapse = 'collapse';
        });

        clonedRoot.querySelectorAll<HTMLTableCellElement>('th').forEach((th) => {
          th.style.whiteSpace = 'normal';
          th.style.overflowWrap = 'break-word';
          th.style.verticalAlign = 'middle';
          th.style.lineHeight = '1.35';
          const padTop = parseFloat(win.getComputedStyle(th).paddingTop) || 0;
          const padBot = parseFloat(win.getComputedStyle(th).paddingBottom) || 0;
          if (padTop < 6) th.style.paddingTop = '6px';
          if (padBot < 6) th.style.paddingBottom = '6px';
        });

        clonedRoot.querySelectorAll<HTMLTableCellElement>('td').forEach((td) => {
          td.style.verticalAlign = 'middle';
          const txt = (td.textContent || '').trim();
          const looksNumericOrDate = /^(Rp\s|\+|-|\d|—)/.test(txt);
          if (!looksNumericOrDate && txt.length > 22 && !td.querySelector('button, input, select')) {
            td.style.whiteSpace = 'normal';
            td.style.overflowWrap = 'break-word';
          }
        });

        clonedRoot
          .querySelectorAll<HTMLElement>(
            '[class*="h-52"], [class*="h-48"], [class*="h-44"], [class*="h-40"]'
          )
          .forEach((box) => {
            if ((box.textContent?.trim().length || 0) > 0) {
              const currH = parseFloat(win.getComputedStyle(box).height) || 192;
              box.style.height = 'auto';
              box.style.minHeight = `${currH}px`;
              box.style.paddingBottom = '10px';
            }
          });

        clonedRoot.querySelectorAll<SVGElement>('svg[data-cap-w][data-cap-h]').forEach((svg) => {
          const w = svg.getAttribute('data-cap-w');
          const h = svg.getAttribute('data-cap-h');
          if (w && h) {
            svg.setAttribute('width', w);
            svg.setAttribute('height', h);
          }
          svg.setAttribute('shape-rendering', 'geometricPrecision');
        });

        liveCanvasSnapshots.forEach(({ id, dataUrl }) => {
          const clonedCv = clonedRoot.querySelector<HTMLCanvasElement>(
            `canvas[data-cap-canvas="${id}"]`
          );
          if (clonedCv && clonedCv.parentNode) {
            const img = clonedDoc.createElement('img');
            img.src = dataUrl;
            img.className = clonedCv.className;
            img.style.width = clonedCv.style.width || `${clonedCv.width}px`;
            img.style.height = clonedCv.style.height || `${clonedCv.height}px`;
            clonedCv.parentNode.replaceChild(img, clonedCv);
          }
        });

        clonedRoot.querySelectorAll<HTMLElement>('[data-cap-val]').forEach((ctrl) => {
          const val = ctrl.getAttribute('data-cap-val') || '';
          const isPlaceholder = ctrl.getAttribute('data-cap-placeholder') === '1';
          const cs = win.getComputedStyle(ctrl);
          const replacement = clonedDoc.createElement('span');
          replacement.textContent = val || '—';

          const safeClasses = (ctrl.getAttribute('class') || '')
            .split(/\s+/)
            .filter(
              (c) =>
                c &&
                c !== 'truncate' &&
                !/^w-\d+$/.test(c) &&
                !/^max-w-/.test(c) &&
                !/^min-w-/.test(c)
            )
            .join(' ');
          replacement.className = safeClasses;

          replacement.style.display = cs.width === '100%' || ctrl.classList.contains('w-full')
            ? 'block'
            : 'inline-block';
          replacement.style.textAlign =
            cs.textAlign === 'right'
              ? 'right'
              : cs.textAlign === 'center'
              ? 'center'
              : 'left';
          replacement.style.fontFamily = cs.fontFamily;
          replacement.style.fontSize = cs.fontSize;
          replacement.style.fontWeight = cs.fontWeight;
          replacement.style.lineHeight = '1.4';
          replacement.style.letterSpacing = cs.letterSpacing;
          replacement.style.whiteSpace = 'normal';
          replacement.style.overflowWrap = 'break-word';
          replacement.style.overflow = 'visible';
          replacement.style.color = isPlaceholder
            ? '#64748B'
            : normalizeColor(cs.color) || cs.color || '#FFFFFF';
          replacement.style.backgroundColor = 'transparent';
          replacement.style.border = 'none';
          replacement.style.padding = '1px 0';
          replacement.style.margin = '0';
          ctrl.parentNode?.replaceChild(replacement, ctrl);
        });
      },
    });

  try {
    let lastError: unknown = null;
    for (const candidateScale of scaleCandidates) {
      try {
        const canvas = await runHtml2CanvasAtScale(candidateScale);
        if (canvas && canvas.width > 0 && canvas.height > 0) {
          const blob = await canvasToLosslessPngBlob(canvas);
          return {
            blob,
            width: canvas.width,
            height: canvas.height,
            scale: candidateScale,
          };
        }
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError instanceof Error ? lastError : new Error('Gagal merender screenshot Ultra-HD.');
  } finally {
    docEl.style.backgroundColor = prevDocBg;
    bodyEl.style.backgroundColor = prevBodyBg;
    element.removeAttribute(markerAttr);
    stampedNodes.forEach((node) => {
      node.removeAttribute('data-cap-val');
      node.removeAttribute('data-cap-placeholder');
      node.removeAttribute('data-cap-canvas');
      node.removeAttribute('data-cap-expand-v');
    });
    stampedSvgs.forEach((svg) => {
      svg.removeAttribute('data-cap-w');
      svg.removeAttribute('data-cap-h');
    });
  }
}

async function tryWriteClipboardPngSyncFirst(
  blobPromise: Promise<{ blob: Blob; width: number; height: number; scale: number }>
): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }

  // Attempt 1: Pass Promise<Blob> synchronously inside click gesture (best Chrome/Safari support)
  try {
    const item = new ClipboardItem({
      'image/png': blobPromise.then((res) => res.blob),
    });
    await navigator.clipboard.write([item]);
    return true;
  } catch {
    // Fallback to writing resolved Blob directly
    try {
      const resolved = await blobPromise;
      const item = new ClipboardItem({ 'image/png': resolved.blob });
      await navigator.clipboard.write([item]);
      return true;
    } catch {
      return false;
    }
  }
}

export async function captureElementToPng({
  element,
  filename,
  backgroundColor = '#0A0E17',
  scale,
  copyToClipboard = true,
}: CaptureElementOptions): Promise<CaptureElementResult> {
  const renderPromise = renderElementToUhdPngBlob({
    element,
    backgroundColor,
    scale,
  });

  const clipboardPromise = copyToClipboard
    ? tryWriteClipboardPngSyncFirst(renderPromise)
    : Promise.resolve(false);

  const rendered = await renderPromise;
  triggerPngDownload(rendered.blob, filename);
  const copiedToClipboard = await clipboardPromise;

  return {
    ...rendered,
    copiedToClipboard,
  };
}

export async function copyElementToClipboardPng({
  element,
  filename,
  backgroundColor = '#0A0E17',
  scale,
}: Omit<CaptureElementOptions, 'copyToClipboard'>): Promise<CaptureElementResult> {
  const renderPromise = renderElementToUhdPngBlob({
    element,
    backgroundColor,
    scale,
  });

  // Start clipboard write synchronously during click event to keep browser user activation
  const clipboardPromise = tryWriteClipboardPngSyncFirst(renderPromise);
  const rendered = await renderPromise;
  const copiedToClipboard = await clipboardPromise;

  // Fallback if browser/iframe blocks clipboard write: save lossless PNG automatically so quality is never lost
  if (!copiedToClipboard) {
    triggerPngDownload(rendered.blob, filename);
  }

  return {
    ...rendered,
    copiedToClipboard,
  };
}
