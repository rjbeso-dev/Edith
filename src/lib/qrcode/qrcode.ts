import QRCode from 'qrcode'

const QR_CODE_SIZE = 512

export async function generateQRCodeDataURL(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: QR_CODE_SIZE,
    margin: 1,
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  })
}
