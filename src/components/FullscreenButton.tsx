'use client';
export function FullscreenButton() {
  const toggle = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  return <button onClick={toggle} className="fixed bottom-3 right-3 z-10 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white/40 opacity-40 hover:opacity-100">Full screen (F11)</button>;
}
