'use client';
import { QRCodeSVG } from 'qrcode.react';

/**
 * The room's short link as a QR code for the big screen's lobby (house-party C11). Its own module,
 * so the QR library loads only when a lobby draws the code: never with a table or a watch page.
 * Ink (`currentColor`) on the ivory tile with the standard four-module margin; level M survives
 * some glare on a TV.
 */
export function JoinQr({ url, link }: { url: string; link: string }) {
  return (
    <QRCodeSVG
      className="screen-join__qr"
      value={url}
      level="M"
      marginSize={4}
      size={256}
      fgColor="currentColor"
      bgColor="transparent"
      aria-label={`QR code for ${link}`}
    />
  );
}
