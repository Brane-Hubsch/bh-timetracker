<!doctype html>
<html lang="{{ $language }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <title>{{ $subject }}</title>
    <style>
        @font-face { font-family: Inter; src: url('{{ asset('mail/inter-regular.woff2') }}') format('woff2'); font-weight: 400; }
        @font-face { font-family: Inter; src: url('{{ asset('mail/inter-medium.woff2') }}') format('woff2'); font-weight: 500; }
        @font-face { font-family: Inter; src: url('{{ asset('mail/inter-semibold.woff2') }}') format('woff2'); font-weight: 600; }
    </style>
    <style>
        :root { color-scheme: light dark; }

        @media screen and (max-width: 480px) {
            .email-outer-padding { padding-right: 12px !important; padding-left: 12px !important; }
            .email-card, .email-footer { padding-right: 24px !important; padding-left: 24px !important; }
            .email-card { padding-top: 24px !important; padding-bottom: 24px !important; }
        }
    </style>
    <style>
        @media (prefers-color-scheme: dark) {
            .email-background { background-color: #060607 !important; }
            .email-card { background-color: #18181b !important; border-color: #28282c !important; }
            .email-foreground { color: #fcfcfc !important; }
            .email-muted { color: #a4a4ac !important; }
            .email-divider { border-color: #28282c !important; }
            .email-button { background-color: #9b70ff !important; color: #0e0b19 !important; }
            .email-link { color: #9b70ff !important; }
            .email-error { background-color: #351d20 !important; }
            .email-error-text { color: #eb7872 !important; }
        }
    </style>
</head>
<body class="email-background" style="margin: 0; padding: 0; background-color: #f5f5f5; -webkit-text-size-adjust: 100%;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="email-background" bgcolor="#f5f5f5">
    <tr>
        <td align="center">
            <!--[if mso]><table role="presentation" width="680" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 680px; table-layout: fixed;">
                <tr>
                    <td class="email-outer-padding" style="padding: 24px 32px;">
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout: fixed;">
                            <tr>
                                <td align="left" class="email-card email-foreground" bgcolor="#ffffff"
                                    style="padding: 32px; border: 1px solid #dedee0; border-radius: 16px; background-color: #ffffff; color: #18181b; font-family: Inter, 'Segoe UI', Arial, sans-serif; word-break: break-word; overflow-wrap: anywhere;">
                                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom: 24px;">
                                        <tr>
                                            <td width="36" valign="middle">
                                                <img src="{{ asset('email-logo.png') }}" width="36" height="36" alt="" style="display: block; border: 0; width: 36px; height: 36px;">
                                            </td>
                                            <td valign="middle" class="email-foreground" style="padding-left: 12px; color: #18181b; font-family: Inter, 'Segoe UI', Arial, sans-serif; font-size: 18px; font-weight: 600; line-height: 26px;">
                                                {{ $brand }}
                                            </td>
                                        </tr>
                                    </table>

                                    <h1 class="email-foreground" style="margin: 0 0 12px; color: #18181b; font-size: 20px; font-weight: 600; line-height: 28px;">{{ $heading }}</h1>
                                    @foreach ($introLines as $line)
                                        <p class="email-foreground" style="margin: {{ $loop->first ? '0' : '12px 0 0' }}; color: #18181b; font-size: 16px; line-height: 28px;">{{ $line }}</p>
                                    @endforeach

                                    @if ($actionUrl !== null)
                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-top: 24px;">
                                            <tr>
                                                <td class="email-button" bgcolor="#7e41ed" style="border-radius: 24px; background-color: #7e41ed; mso-padding-alt: 8px 16px;">
                                                    <a href="{{ $actionUrl }}" class="email-button" style="display: inline-block; padding: 8px 16px; border-radius: 24px; color: #fcfcfc; background-color: #7e41ed; font-family: Inter, 'Segoe UI', Arial, sans-serif; font-size: 16px; font-weight: 500; line-height: 24px; text-decoration: none; mso-padding-alt: 0;">{{ $actionText }}</a>
                                                </td>
                                            </tr>
                                        </table>

                                        @foreach ($outroLines as $line)
                                            <p class="email-muted" style="margin: 12px 0 0; color: #606067; font-size: 14px; line-height: 24px;">{{ $line }}</p>
                                        @endforeach

                                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top: 24px; table-layout: fixed;">
                                            <tr>
                                                <td class="email-divider" style="padding-top: 8px; border-top: 1px solid #dedee0;">
                                                    <p class="email-muted" style="margin: 0 0 4px; color: #606067; font-size: 14px; line-height: 24px;">{{ $linkHint }}</p>
                                                    <a href="{{ $actionUrl }}" class="email-link" style="color: #7e41ed; font-size: 14px; font-weight: 500; line-height: 24px; text-decoration: none; word-break: break-all; overflow-wrap: anywhere;">{{ $actionUrl }}</a>
                                                </td>
                                            </tr>
                                        </table>
                                    @endif

                                    @if ($detailLabel !== null)
                                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top: 24px; table-layout: fixed;">
                                            <tr>
                                                <td class="email-error email-error-text" bgcolor="#ffe1e2" style="padding: 12px 16px; border-radius: 8px; background-color: #ffe1e2; color: #a43532; font-size: 14px; line-height: 24px;">
                                                    <p style="margin: 0 0 4px; font-weight: 500;">{{ $detailLabel }}</p>
                                                    @foreach ($details as $detail)
                                                        <p style="margin: 0; white-space: pre-wrap;">{{ $detail }}</p>
                                                    @endforeach
                                                </td>
                                            </tr>
                                        </table>
                                    @endif
                                </td>
                            </tr>
                            <tr>
                                <td align="left" class="email-footer email-muted" style="padding: 16px 32px 0; color: #606067; font-family: Inter, 'Segoe UI', Arial, sans-serif; font-size: 12px; line-height: 20px; word-break: break-word; overflow-wrap: anywhere;">
                                    <p style="margin: 0 0 4px;">{{ $reason }}</p>
                                    <p style="margin: 0;">{{ $automaticNotice }}</p>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>
            <!--[if mso]></td></tr></table><![endif]-->
        </td>
    </tr>
</table>
</body>
</html>
