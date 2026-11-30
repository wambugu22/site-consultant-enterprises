import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://siteconsultantenterprises.co.ke',
  build: {
    format: 'directory',
    inlineStylesheets: 'always',
  },
});
