import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  devicePreviewConfig,
  type PreviewDevice,
  type PreviewCutout,
} from './device-preview-config';
import './DevicePreview.css';
export default function DevicePreview() {
  const [device, setDevice] = useState<PreviewDevice>('iphone');
  const [landscape, setLandscape] = useState(false);
  const [cutout, setCutout] = useState<PreviewCutout>('notch');
  const [side, setSide] = useState<'left' | 'right'>('left');
  const [guides, setGuides] = useState(false);
  const [space, setSpace] = useState({ width: 1000, height: 800 });
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const config = devicePreviewConfig(device, landscape, cutout, side);
  const outerWidth = config.width + config.bezel * 2;
  const outerHeight = config.height + config.bezel * 2;
  const scale = Math.min(
    1,
    Math.max(0.1, (space.width - 40) / outerWidth),
    Math.max(0.1, (space.height - 40) / outerHeight),
  );
  useEffect(() => {
    if (!stage.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setSpace({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);
  const applyInsets = useCallback(() => {
    const root = frame.current?.contentDocument?.documentElement;
    if (!root) return;
    const { insets } = devicePreviewConfig(device, landscape, cutout, side);
    for (const [side, value] of Object.entries(insets))
      root.style.setProperty(`--ft-preview-safe-${side}`, `${value}px`);
  }, [device, landscape, cutout, side]);
  useEffect(applyInsets, [applyInsets]);
  return (
    <main className="dp-page">
      <header className="dp-toolbar">
        <div className="dp-heading">
          <strong>FairyTails</strong>
          <span>Device preview</span>
        </div>
        <label>
          Device
          <select
            value={device}
            onChange={(e) => setDevice(e.target.value as PreviewDevice)}
          >
            <option value="iphone">iPhone</option>
            <option value="ipad">iPad 11-inch</option>
          </select>
        </label>
        {device === 'iphone' && (
          <label>
            Screen cutout
            <select
              value={cutout}
              onChange={(e) => setCutout(e.target.value as PreviewCutout)}
            >
              <option value="notch">Notch</option>
              <option value="island">Dynamic Island</option>
            </select>
          </label>
        )}
        {device === 'iphone' && landscape && (
          <button
            type="button"
            onClick={() => setSide(side === 'left' ? 'right' : 'left')}
            aria-label="Switch cutout side"
          >
            Cutout on {side}
          </button>
        )}
        <button
          onClick={() => setLandscape((value) => !value)}
          aria-label="Rotate device"
        >
          Rotate: {landscape ? 'Landscape' : 'Portrait'}
        </button>
        <button
          onClick={() => {
            if (frame.current) frame.current.src = '/';
          }}
        >
          Back to lobby
        </button>
        <button onClick={() => frame.current?.contentWindow?.location.reload()}>
          Reload app
        </button>
        <label className="dp-check">
          <input
            type="checkbox"
            checked={guides}
            onChange={(e) => setGuides(e.target.checked)}
          />
          Safe-area guides
        </label>
        <a href="/" target="_blank" rel="noreferrer">
          Open app
        </a>
      </header>
      <div className="dp-stage" ref={stage}>
        <div style={{ width: outerWidth * scale, height: outerHeight * scale }}>
          <div
            className="dp-device"
            style={{
              width: outerWidth,
              height: outerHeight,
              padding: config.bezel,
              borderRadius: config.radius + config.bezel,
              transform: `scale(${scale})`,
            }}
          >
            <div
              className="dp-screen"
              style={{
                width: config.width,
                height: config.height,
                borderRadius: config.radius,
              }}
            >
              <iframe
                ref={frame}
                src="/"
                title="FairyTails interactive device preview"
                data-device-preview="true"
                allow="autoplay"
                onLoad={applyInsets}
              />
              {device === 'iphone' && (
                <div
                  aria-hidden="true"
                  data-side={side}
                  className={`dp-cutout dp-${cutout} ${landscape ? 'dp-cutout-landscape' : ''}`}
                />
              )}
              {guides && (
                <div
                  className="dp-guides"
                  aria-hidden="true"
                  style={{
                    top: config.insets.top,
                    right: config.insets.right,
                    bottom: config.insets.bottom,
                    left: config.insets.left,
                  }}
                />
              )}
              <div
                className="dp-home"
                aria-hidden="true"
                style={{ width: device === 'iphone' ? 134 : 220 }}
              />
            </div>
          </div>
        </div>
      </div>
      <footer className="dp-footer">
        <span>
          {config.width} x {config.height} / {Math.round(scale * 100)}% display
          scale
        </span>
        <span>
          Interactive layout preview. Notch and safe areas are simulated; Safari
          browser bars and device performance are not.
        </span>
      </footer>
    </main>
  );
}
