import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';

// Geometry is traced in the 360 × 640 art coordinate system. Both faces
// pivot about the same sloped hinge, including as the camera zooms.
const cases = {
  garden: {
    x: 77, y: 414, slope: -.155, depth: 64, height: 148, side: 42, ringTop: 352, ringBottom: 432,
    outside: 'M63 416 Q61 383 69 372 Q77 358 109 355 L196 346 Q216 345 232 354 L276 390 Q289 399 290 415 L290 441 Q289 452 278 455 L134 470 Q107 473 97 462 L68 435 Q63 428 63 416Z',
    inside: 'M78 419 Q59 413 53 397 Q47 378 56 339 L63 300 Q67 272 88 263 Q101 254 126 253 L190 249 Q219 247 232 262 Q250 279 249 303 L232 390 Q227 402 217 402Z',
    ring: 'M130 429 Q135 403 163 389 L158 374 Q157 363 169 361 Q182 356 195 363 L203 371 Q203 381 192 390 Q215 395 222 416 L216 417 Q210 398 189 392 L182 398 L174 393 Q146 400 137 428Z',
  },
  velvet: {
    x: 135, y: 404, slope: .14, depth: 96, height: 179, side: -68, ringTop: 355, ringBottom: 462,
    outside: 'M36 475 Q36 434 51 409 Q65 391 98 382 Q134 367 166 366 Q204 364 248 375 Q300 382 316 401 Q332 421 329 464 Q315 478 291 490 Q259 508 239 511 Q164 508 132 506 L56 493 Q38 489 36 482Z',
    inside: 'M139 410 Q124 397 120 369 L113 303 Q110 281 122 263 Q136 240 165 233 Q182 228 210 232 L282 241 Q317 246 338 268 Q355 286 358 314 L350 403 Q347 434 328 449 L308 445 Q318 432 318 423Z',
    ring: 'M116 446 Q123 421 154 393 L151 386 Q149 379 158 371 Q166 361 182 363 Q195 362 205 371 Q212 380 204 395 L197 403 Q231 422 245 459 L239 458 Q228 425 191 408 L181 414 L169 404 Q135 421 121 446Z',
  },
};

export function RingBox({look, opening}: {look: keyof typeof cases; opening: number}) {
  const box = cases[look];
  const angle = opening * Math.PI / 2;
  const lift = box.depth * Math.cos(angle) - box.height * Math.sin(angle);
  // The nearer edge moves towards the viewer before the lining turns into view.
  const reach = box.side * Math.cos(angle);
  function hinge(scale: number, shear: number) {
    const offset = box.y - box.slope * box.x;
    return `matrix(${1 - shear * box.slope},${(1 - scale) * box.slope},${shear},${scale},${-shear * offset},${(1 - scale) * offset})`;
  }
  function plate(file: string, outline?: string, transform?: string) {
    return <div style={{position: 'absolute', inset: 0, transform, transformOrigin: '0 0'}}>
      <Img src={staticFile(`ring-reveal/${file}-${look}.jpg`)} style={{width: '100%', height: '100%', clipPath: outline ? `path('${outline}')` : undefined}} />
    </div>;
  }
  // Use the original photographs at rest for pixel-perfect first and last poses.
  if (opening === 0 || opening === 1) return <Img src={staticFile(`ring-reveal/${opening === 0 ? 'lid-closed' : '03-ring-reveal'}-${look}.jpg`)} style={{width: '100%', height: '100%'}} />;
  const linerScale = Math.max(0, -lift / box.height);
  const shellScale = Math.max(.12, lift / box.depth);
  const shellOpacity = Math.min(1, Math.max(0, (lift + 15) / 17));
  const coveredFraction = Math.min(1, Math.max(0, (.56 - opening) / .30));
  const ringEdge = box.ringTop + (box.ringBottom - box.ringTop) * coveredFraction;
  return <AbsoluteFill style={{width: 360, height: 640, transform: 'scale(3)', transformOrigin: '0 0'}}>
    {plate('tray')}
    {linerScale > 0 && plate('lid-empty', box.inside, hinge(linerScale, -reach / box.height))}
    <div style={{position: 'absolute', inset: 0, clipPath: `inset(${ringEdge}px 0 0)`}}>
      {plate('lid-base', box.ring)}
    </div>
    {shellOpacity > 0 && <div style={{position: 'absolute', inset: 0, opacity: shellOpacity}}>
      {plate('lid-closed', box.outside, hinge(shellScale, (reach - box.side) / box.depth))}
    </div>}
    <div style={{position: 'absolute', inset: 0, opacity: Math.max(0, (opening - .84) / .16)}}>
      {opening > .84 && plate('03-ring-reveal')}
    </div>
  </AbsoluteFill>;
}
