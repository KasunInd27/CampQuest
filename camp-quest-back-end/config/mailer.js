// config/mailer.js
// Single SMTP transporter for the whole backend. Credentials come only from the environment.
import nodemailer from 'nodemailer';

let transporter = null;

export const isMailConfigured = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

export const getTransporter = () => {
  if (!isMailConfigured()) {
    throw new Error('Email is not configured: set SMTP_USER and SMTP_PASS');
  }

  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }

  return transporter;
};

export const getFromAddress = () => process.env.FROM_EMAIL || process.env.SMTP_USER;

// Lets tests swap in a fake transport without touching real SMTP.
export const setTransporterForTesting = (fake) => {
  transporter = fake;
};
