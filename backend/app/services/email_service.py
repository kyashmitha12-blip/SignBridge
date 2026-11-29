"""Email service for SignBridge XR.

Stage 1 — Development mode
--------------------------
In DEV_MODE=true, no real email is sent.  Instead, the reset URL is printed to
the server console so developers can test the flow without an SMTP server.

Production wiring
-----------------
To send real emails, set DEV_MODE=false and add the following to .env:

    SMTP_HOST=smtp.example.com
    SMTP_PORT=587
    SMTP_USER=noreply@example.com
    SMTP_PASSWORD=your-smtp-password
    FRONTEND_URL=https://app.signbridge.example.com

Then replace the TODO block below with an actual SMTP call using either:
  • Python's built-in smtplib + ssl / email.mime packages, or
  • A third-party library such as fastapi-mail, aiosmtplib, or SendGrid.

Example using fastapi-mail:
    from fastapi_mail import FastMail, MessageSchema, ConnectionConfig
    conf = ConnectionConfig(
        MAIL_USERNAME=settings.SMTP_USER,
        MAIL_PASSWORD=settings.SMTP_PASSWORD,
        MAIL_FROM=settings.SMTP_USER,
        MAIL_PORT=settings.SMTP_PORT,
        MAIL_SERVER=settings.SMTP_HOST,
        MAIL_STARTTLS=True,
        MAIL_SSL_TLS=False,
    )
    message = MessageSchema(
        subject="Reset your SignBridge XR password",
        recipients=[recipient_email],
        body=body,
        subtype="html",
    )
    fm = FastMail(conf)
    await fm.send_message(message)
"""

import logging

from app.core.config import settings

logger = logging.getLogger("signbridge.email")


def send_password_reset_email(recipient_email: str, raw_token: str) -> None:
    """Send (or log in dev) a password-reset email.

    Args:
        recipient_email: The user's email address.
        raw_token: The unencrypted reset token to include in the link.
    """
    reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={raw_token}"
    subject = "Reset your SignBridge XR password"
    body = (
        f"<p>Hello,</p>"
        f"<p>We received a request to reset the password for your SignBridge XR account.</p>"
        f"<p>Click the link below to choose a new password. "
        f"This link expires in <strong>1 hour</strong> and can only be used once.</p>"
        f"<p><a href='{reset_url}'>{reset_url}</a></p>"
        f"<p>If you did not request a password reset, you can safely ignore this email.</p>"
        f"<p>— The SignBridge XR Team</p>"
    )

    if settings.DEV_MODE:
        # ----------------------------------------------------------------
        # DEV MODE: log the reset URL to the console for easy testing.
        # No email is actually sent.
        # ----------------------------------------------------------------
        logger.warning(
            "[DEV MODE] Password reset requested for %s\n"
            "  Reset URL: %s\n"
            "  (In production this would be sent via SMTP.)",
            recipient_email,
            reset_url,
        )
        print(
            f"\n{'='*60}\n"
            f"[DEV] Password Reset Link for {recipient_email}\n"
            f"  {reset_url}\n"
            f"{'='*60}\n"
        )
        return

    # TODO: Replace with real SMTP / transactional email call in production.
    # See module-level docstring for guidance.
    raise NotImplementedError(
        "Real SMTP sending is not configured. "
        "Set DEV_MODE=true or implement SMTP in email_service.py."
    )
