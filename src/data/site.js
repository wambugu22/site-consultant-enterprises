import rawSite from './site.json';

const rawWhatsapp = rawSite.whatsappNumber || '[WHATSAPP_NUMBER]';
const cleanWhatsapp = rawWhatsapp.startsWith('[') ? rawWhatsapp : rawWhatsapp.replace(/\D/g, '');
const cleanPhone = rawSite.phone.replace(/[^\d+]/g, '');

export const site = {
  ...rawSite,
  phoneHref: `tel:${cleanPhone}`,
  whatsappNumber: cleanWhatsapp,
  whatsappHref: `https://wa.me/${cleanWhatsapp}`,
  whatsappConfirmed: !rawWhatsapp.startsWith('['),
};
