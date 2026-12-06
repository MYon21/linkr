import type { ReactNode } from "react";

/** Lightweight stand-in shown while the 3D scene loads or when WebGL is unavailable. The demo still works. */
export function ResponsiveHeroFallback({ screen }: { screen: ReactNode }) {
  return (
    <div className="lk-fallback">
      <div className="lk-fallback-platform" aria-hidden="true"><i /><i /><i /></div>
      <div className="lk-fallback-phone">{screen}</div>
    </div>
  );
}
