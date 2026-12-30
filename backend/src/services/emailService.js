const SibApiV3Sdk = require('@getbrevo/brevo');
const nodemailer = require('nodemailer');
require('dotenv').config();

// Detailed environment check
const checkEnvironment = () => {
    return {
        hasApiKey: !!process.env.BREVO_API_KEY,
        hasEmailFrom: !!process.env.EMAIL_FROM,
        isValidFormat: process.env.BREVO_API_KEY?.startsWith('xkeysib-') || false,
        hasSmtp: Boolean(process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS),
    };
};

// Initialize the Brevo API client
const apiInstance = new SibApiV3Sdk.TransactionalEmailsApi();

// Verify Brevo email configuration
const testEmailConfig = () => {
    const envCheck = checkEnvironment();

    if (!envCheck.hasApiKey || !envCheck.hasEmailFrom || !envCheck.isValidFormat) {
        return false;
    }

    try {
        apiInstance.setApiKey(SibApiV3Sdk.TransactionalEmailsApiApiKeys.apiKey, process.env.BREVO_API_KEY);
        return true;
    } catch (error) {
        console.error('ERROR: Failed to set Brevo API key:', error.message);
        return false;
    }
};

const sendViaSmtp = async (to, subject, htmlContent, attachments = []) => {
    const port = parseInt(process.env.EMAIL_PORT || '587', 10);
    const transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port,
        secure: port === 465,
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
        },
    });

    const fromAddress = process.env.EMAIL_FROM || process.env.EMAIL_USER;
    const fromName = process.env.EMAIL_FROM_NAME || 'Genesis — Smart Tuition System';

    const mailOptions = {
        from: `"${fromName}" <${fromAddress}>`,
        to,
        subject,
        html: htmlContent,
        attachments: attachments.map((att) => ({
            filename: att.name,
            content: Buffer.from(att.content, 'base64'),
            contentType: att.contentType || 'image/png',
            ...(att.cid ? { cid: att.cid } : {}),
        })),
    };

    const info = await transporter.sendMail(mailOptions);
    return { success: true, provider: 'smtp', data: info };
};

const sendEmail = async (to, subject, htmlContent, attachments = []) => {
    const envCheck = checkEnvironment();
    let brevoError = null;

    // 1. Try Brevo transactional email API when configured
    if (testEmailConfig()) {
        try {
            const sendSmtpEmail = new SibApiV3Sdk.SendSmtpEmail();
            sendSmtpEmail.to = [{ email: to }];
            sendSmtpEmail.subject = subject;
            sendSmtpEmail.htmlContent = htmlContent;
            sendSmtpEmail.sender = {
                name: process.env.EMAIL_FROM_NAME || 'Genesis — Smart Tuition System',
                email: process.env.EMAIL_FROM,
            };

            if (Array.isArray(attachments) && attachments.length > 0) {
                sendSmtpEmail.attachment = attachments.map((att) => ({
                    name: att.name,
                    content: att.content,
                }));
            }

            const data = await apiInstance.sendTransacEmail(sendSmtpEmail);
            console.log(`Email sent via Brevo to ${to}`);
            return { success: true, provider: 'brevo', data };
        } catch (error) {
            brevoError = error;
            console.warn(
                'Brevo send failed, checking SMTP fallback:',
                error.response?.statusCode || error.response?.status || '',
                error.response?.body || error.message
            );
        }
    }

    // 2. Fallback to Nodemailer SMTP if configured
    if (envCheck.hasSmtp) {
        try {
            const smtpResult = await sendViaSmtp(to, subject, htmlContent, attachments);
            console.log(`Email sent via SMTP to ${to}`);
            return smtpResult;
        } catch (smtpError) {
            console.error('SMTP send failed:', smtpError.message);
            const rawMsg = String(smtpError.message || '');
            const isAuthError = rawMsg.includes('535') || rawMsg.toLowerCase().includes('invalid login') || rawMsg.toLowerCase().includes('badcredentials');
            const friendlyError = isAuthError
                ? 'Email credentials rejected (Brevo API key / Gmail SMTP password invalid). Please update BREVO_API_KEY or set a Gmail App Password for EMAIL_PASS in backend/.env.'
                : (rawMsg || brevoError?.message || 'Failed to send email');
            return {
                success: false,
                error: friendlyError,
                details: smtpError.response || brevoError?.response?.body || 'No additional details available',
            };
        }
    }

    return {
        success: false,
        error: brevoError?.message || 'Email service is not configured. Please set Brevo or SMTP credentials.',
        details: brevoError?.response?.body || 'No additional details available',
    };
};

const sendIdCardEmail = async ({ to, name, id, role = 'Member', idCardDataUrl }) => {
    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(to).trim())) {
        return { success: false, error: 'A valid recipient email address is required.' };
    }
    if (!idCardDataUrl || typeof idCardDataUrl !== 'string') {
        return { success: false, error: 'ID card image data is required.' };
    }

    const base64Content = idCardDataUrl.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
    if (!base64Content) {
        return { success: false, error: 'Invalid ID card image format.' };
    }

    const safeName = String(name || 'Genesis Member').replace(/[<>]/g, '');
    const safeId = String(id || 'GEN-ID').replace(/[<>]/g, '');
    const safeRole = String(role || 'Member').replace(/[<>]/g, '');
    const fileName = `${safeId.replace(/[^a-zA-Z0-9_-]/g, '_')}_id_card.png`;
    const year = new Date().getFullYear();

    const subject = `Your Official Genesis ID Card (${safeId})`;
    const htmlContent = `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #F8FAFC; padding: 32px 16px; color: #0F172A;">
            <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; overflow: hidden; border: 1px solid #E2E8F0; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);">
                <div style="background: linear-gradient(135deg, #1E1B4B 0%, #312E81 55%, #4F46E5 100%); padding: 28px 28px 24px; color: #FFFFFF;">
                    <div style="font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; color: #A5B4FC; font-weight: 700;">Genesis — Smart Tuition System</div>
                    <h1 style="margin: 8px 0 4px; font-size: 22px; font-weight: 700; color: #FFFFFF;">Your Official Digital ID Card</h1>
                    <p style="margin: 0; font-size: 13px; color: #E0E7FF;">Issued ${year} • Valid for authorized campus &amp; portal access</p>
                </div>
                <div style="padding: 28px;">
                    <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6;">Hello <strong>${safeName}</strong>,</p>
                    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #334155;">
                        Your official <strong>Genesis — Smart Tuition System</strong> identity card has been generated and attached to this email as a high-resolution PNG file (<code>${fileName}</code>).
                    </p>
                    <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px 20px; margin-bottom: 20px;">
                        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                            <tr>
                                <td style="padding: 6px 0; color: #64748B; width: 120px;">Full Name</td>
                                <td style="padding: 6px 0; font-weight: 600; color: #0F172A;">${safeName}</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 0; color: #64748B;">Official ID</td>
                                <td style="padding: 6px 0; font-weight: 700; color: #4F46E5; font-family: monospace;">${safeId}</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 0; color: #64748B;">Role</td>
                                <td style="padding: 6px 0; font-weight: 600; color: #0F172A;">${safeRole}</td>
                            </tr>
                        </table>
                    </div>
                    <p style="margin: 0; font-size: 13px; color: #64748B; line-height: 1.5;">
                        Please save the attached ID card image on your phone or print a copy for quick QR verification at Genesis classes.
                    </p>
                </div>
                <div style="background: #0F172A; padding: 14px 28px; text-align: center; font-size: 12px; color: #94A3B8;">
                    &copy; ${year} Genesis — Smart Tuition System. All rights reserved.
                </div>
            </div>
        </div>
    `;

    return sendEmail(to.trim(), subject, htmlContent, [
        {
            name: fileName,
            content: base64Content,
            contentType: 'image/png',
        },
    ]);
};

module.exports = {
    sendEmail,
    sendIdCardEmail,
    testEmailConfig,
    checkEnvironment,
};