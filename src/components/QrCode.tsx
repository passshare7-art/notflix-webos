import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrCode({ value, size = 260 }: { value: string; size?: number }) {
  const [svgDataUrl, setSvgDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: { dark: '#0B0B0D', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setSvgDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!svgDataUrl) {
    return <div className="nf-skeleton" style={{ width: size, height: size, borderRadius: 12 }} />;
  }

  return (
    <img
      src={svgDataUrl}
      width={size}
      height={size}
      alt="QR Code"
      style={{ borderRadius: 12, background: '#FFFFFF', display: 'block' }}
    />
  );
}
