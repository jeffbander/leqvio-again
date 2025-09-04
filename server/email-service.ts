import { MailService } from '@sendgrid/mail';

if (!process.env.SENDGRID_API_KEY) {
  throw new Error("SENDGRID_API_KEY environment variable must be set");
}

const mailService = new MailService();
mailService.setApiKey(process.env.SENDGRID_API_KEY);

interface EmailAttachment {
  content: string;
  filename: string;
  type: string;
  disposition: string;
}

interface EmailParams {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
  attachments?: EmailAttachment[];
}

export async function sendEmail(params: EmailParams): Promise<boolean> {
  try {
    console.log(`Sending email to: ${params.to}`);
    console.log(`Subject: ${params.subject}`);
    console.log(`Attachments: ${params.attachments?.length || 0}`);
    
    const emailData: any = {
      to: params.to,
      from: params.from,
      subject: params.subject,
      text: params.text || '',
      html: params.html || '',
    };
    
    if (params.attachments && params.attachments.length > 0) {
      emailData.attachments = params.attachments;
      console.log(`Attachment sizes: ${params.attachments.map(a => a.content.length).join(', ')} characters`);
    }
    
    const result = await mailService.send(emailData);
    console.log('Email sent successfully!', result[0].statusCode);
    return true;
  } catch (error: any) {
    console.error('SendGrid email error:', error);
    console.error('SendGrid error details:', error?.response?.body?.errors || 'No additional error details');
    
    // Provide specific error guidance
    if (error.code === 401) {
      console.error('SendGrid API key authentication failed - check SENDGRID_API_KEY');
    } else if (error.code === 403) {
      console.error('SendGrid sender verification issue - check if sender email is verified');
    }
    
    return false;
  }
}

export { mailService };