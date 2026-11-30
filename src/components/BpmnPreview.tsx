import { useEffect, useRef, useState } from 'react';
import Viewer from 'bpmn-js/lib/Viewer';

interface Props {
  xml: string;
  className?: string;
  /** Largest zoom level, so tiny diagrams (one event) are not blown up. */
  maxZoom?: number;
}

interface Canvas {
  zoom(level: number | 'fit-viewport', center?: 'auto'): number;
  resized(): void;
}

/**
 * Read-only BPMN diagram. It only renders once scrolled into view, which keeps
 * a page with ~100 previews (the symbol guide) fast.
 */
export default function BpmnPreview({ xml, className = '', maxZoom = 1.3 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Render straight away if already on (or near) the screen.
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight + 200 && rect.bottom > -200) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !ref.current) return;
    const container = ref.current;
    const viewer = new Viewer({ container });
    let cancelled = false;
    let imported = false;
    const fit = () => {
      if (!imported || container.clientWidth === 0) return;
      const canvas = viewer.get<Canvas>('canvas');
      canvas.resized();
      const zoom = canvas.zoom('fit-viewport', 'auto');
      if (zoom > maxZoom) canvas.zoom(maxZoom, 'auto');
    };
    // Re-fit whenever the card changes size (first layout, window resize, ...).
    const ro = new ResizeObserver(fit);
    viewer
      .importXML(xml)
      .then(() => {
        if (cancelled) return;
        imported = true;
        fit();
        ro.observe(container);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      ro.disconnect();
      viewer.destroy();
    };
  }, [visible, xml, maxZoom]);

  return (
    <div ref={ref} className={`bpmn-preview relative ${className}`}>
      {failed && <p className="absolute inset-0 grid place-items-center text-xs text-slate-400">Preview unavailable</p>}
    </div>
  );
}
