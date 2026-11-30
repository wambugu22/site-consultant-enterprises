import nodemailer from 'nodemailer';
import { getFile, putFile, isGitHubConfigured } from './_lib/github.js';

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  const ct = req.headers['content-type'] || '';
  if (ct.includes('application/json')) return JSON.parse(raw || '{}');
  if (ct.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(raw));
  }
  return {};
}

async function sendEmail(enquiry, file) {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) return false;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: process.env.SMTP_SECURE !== 'false',
    auth: { user, pass },
  });

  const to = process.env.CONTACT_TO_EMAIL || 'siteconsultantenterprises@gmail.com';
  const lines = [
    `New quote request from ${enquiry.name}`,
    '',
    `Company: ${enquiry.company || 'Not provided'}`,
    `Phone: ${enquiry.phone}`,
    `Email: ${enquiry.email || 'Not provided'}`,
    `Project type: ${enquiry.service}`,
    `Location: ${enquiry.location}`,
    `Timeline: ${enquiry.timeline}`,
    `Budget: ${enquiry.budget || 'Not specified'}`,
    '',
    'Project description:',
    enquiry.description,
  ];

  const attachments = [];
  if (file && file.name && file.dataBase64) {
    attachments.push({
      filename: file.name,
      content: Buffer.from(file.dataBase64, 'base64'),
      contentType: file.type || 'application/octet-stream',
    });
  }

  await transporter.sendMail({
    from: `"Site Consultant Website" <${user}>`,
    to,
    replyTo: enquiry.email || undefined,
    subject: `Quote Request: ${enquiry.service} — ${enquiry.location} (${enquiry.name})`,
    text: lines.join('\n'),
    attachments,
  });

  return true;
}

async function saveEnquiryToGitHub(enquiry) {
  if (!isGitHubConfigured()) return false;
  const existing = await getFile('data/enquiries.json');
  const list = existing ? JSON.parse(existing.content || '[]') : [];
  list.unshift(enquiry);
  await putFile(
    'data/enquiries.json',
    JSON.stringify(list.slice(0, 200), null, 2) + '\n',
    `New quote enquiry from ${enquiry.name}`,
    existing?.sha
  );
  return true;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const body = await readBody(req);
    const wantsJson = (req.headers.accept || '').includes('application/json') || (req.headers['content-type'] || '').includes('application/json');

    // Honeypot check: silently succeed without storing or emailing spam.
    if (body.website || body['bot-field']) {
      if (wantsJson) return res.status(200).json({ ok: true });
      res.writeHead(303, { Location: '/contact/success/' });
      return res.end();
    }

    const name = String(body.name || '').trim();
    const company = String(body.company || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim();
    const service = String(body.projectType || body.service || '').trim();
    const location = String(body.location || '').trim();
    const timeline = String(body.timeline || '').trim();
    const budget = String(body.budget || '').trim();
    const description = String(body.description || '').trim();

    if (!name || !phone || !service || !location || !timeline || description.length < 20) {
      return res.status(400).json({ error: 'Please complete all required quote request fields.' });
    }

    const file = body.file && body.file.dataBase64 ? body.file : null;
    const enquiry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      status: 'new',
      name,
      company,
      phone,
      email,
      service,
      location,
      timeline,
      budget,
      description,
      attachmentName: file ? file.name : '',
    };

    const [emailed, saved] = await Promise.all([
      sendEmail(enquiry, file).catch((err) => {
        console.error('Email send error:', err);
        return false;
      }),
      saveEnquiryToGitHub(enquiry).catch((err) => {
        console.error('GitHub enquiry save error:', err);
        return false;
      }),
    ]);

    if (!emailed && !saved) {
      console.warn('Quote enquiry received without SMTP or GitHub env vars configured.');
    }

    if (wantsJson) {
      return res.status(200).json({ ok: true, emailed, saved });
    }
    res.writeHead(303, { Location: '/contact/success/' });
    return res.end();
  } catch (err) {
    console.error('Contact API error:', err);
    return res.status(500).json({ error: 'Unable to submit your request right now.' });
  }
}
