const BRAND = '#FF6347';

export const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const renderLayout = ({
  title,
  preheader,
  heading,
  bodyHtml,
}: {
  title: string;
  preheader: string;
  heading: string;
  bodyHtml: string;
}): string => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="ie=edge">
  <title>${escapeHtml(title)}</title>
  <style>
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    body { height: 100% !important; margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #f1f3f6; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; }
  </style>
</head>
<body style="background-color: #f1f3f6; margin: 0 !important; padding: 0 !important;">
  <div style="display: none; font-size: 1px; color: #fefefe; line-height: 1px; max-height: 0px; max-width: 0px; opacity: 0; overflow: hidden;">
    ${escapeHtml(preheader)}
  </div>
  <table border="0" cellpadding="0" cellspacing="0" width="100%">
    <tr>
      <td align="center" style="padding: 20px;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px;">
          <tr>
            <td align="center" style="padding: 20px 0;">
              <h1 style="font-size: 32px; font-weight: 700; color: ${BRAND}; margin: 0;">EasyEats</h1>
            </td>
          </tr>
          <tr>
            <td align="center" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="padding: 40px;">
                <tr>
                  <td align="center" style="padding-bottom: 20px;">
                    <h2 style="font-size: 28px; font-weight: 600; color: #212529; margin: 0;">${escapeHtml(heading)}</h2>
                  </td>
                </tr>
                <tr>
                  <td align="left" style="color: #495057; font-size: 16px; line-height: 26px;">
                    ${bodyHtml}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding: 30px 10px 20px 10px;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px;">
                <tr>
                  <td align="center" style="color: #868e96; font-size: 12px; line-height: 18px;">
                    <p style="margin: 0;">If you have any questions, please contact our support team.</p>
                    <p style="margin: 10px 0 0 0;">EasyEats Inc</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
