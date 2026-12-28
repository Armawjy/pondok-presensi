<?php

namespace App\Services;

use chillerlan\QRCode\Common\EccLevel;
use chillerlan\QRCode\Output\QRGdImagePNG;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;

class QrCodeImageService
{
    /**
     * Render a QR token string into a base64 PNG data URI safe for DomPDF embedding.
     */
    public function toBase64Png(string $payload, int $scale = 6): string
    {
        $options = new QROptions([
            'outputInterface' => QRGdImagePNG::class,
            'eccLevel' => EccLevel::M,
            'outputBase64' => true,
            'addQuietzone' => true,
            'quietzoneSize' => 2,
            'scale' => $scale,
        ]);

        return (new QRCode($options))->render($payload);
    }
}
