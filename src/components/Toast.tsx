import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Info, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useSim } from '../sim/store';

const CORES = { info: '#2ea6ff', ok: '#26e08a', alerta: '#ffab2e' } as const;

export default function Toast() {
  const toast = useSim((s) => s.toast);
  const [visivel, setVisivel] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toast) return;
    setVisivel(true);
    const el = ref.current;
    let tl: gsap.core.Timeline | null = null;
    const raf = requestAnimationFrame(() => {
      if (!ref.current) return;
      tl = gsap.timeline();
      tl.fromTo(
        ref.current,
        { x: 60, opacity: 0, filter: 'blur(8px)' },
        { x: 0, opacity: 1, filter: 'blur(0px)', duration: 0.5, ease: 'expo.out' },
      )
        .to(ref.current, { opacity: 1, duration: 3.4 })
        .to(ref.current, { x: 40, opacity: 0, duration: 0.4, ease: 'power2.in', onComplete: () => setVisivel(false) });
    });
    return () => {
      cancelAnimationFrame(raf);
      tl?.kill();
    };
  }, [toast?.token]);

  if (!toast || !visivel) return null;
  const cor = CORES[toast.nivel];
  const Icone = toast.nivel === 'ok' ? CheckCircle2 : toast.nivel === 'alerta' ? AlertTriangle : Info;

  return (
    <div className="pointer-events-none fixed right-4 bottom-16 z-[130] md:bottom-12">
      <div
        ref={ref}
        className="hud-panel corner-brackets flex items-center gap-2.5 px-3.5 py-2.5"
        style={{ borderColor: `${cor}66`, boxShadow: `0 0 30px -10px ${cor}` }}
      >
        <Icone size={15} style={{ color: cor }} />
        <span className="num text-[10.5px] font-bold tracking-[0.16em] uppercase" style={{ color: cor }}>
          {toast.texto}
        </span>
      </div>
    </div>
  );
}
