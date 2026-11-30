import rawSite from './site.json';

const whatsappNumber = rawSite.whatsappNumber || '[WHATSAPP_NUMBER]';
const cleanPhone = rawSite.phone.replace(/[^\d+]/g, '');

export const site = {
  ...rawSite,
  phoneHref: `tel:${cleanPhone}`,
  whatsappNumber,
  whatsappHref: `https://wa.me/${whatsappNumber}`,
  whatsappConfirmed: !whatsappNumber.startsWith('['),
};
