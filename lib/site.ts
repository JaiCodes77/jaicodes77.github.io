const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

/** Where the site lives. Vercel fills this in when it builds; set SITE_URL anywhere else. */
export const site = process.env.SITE_URL ?? (host ? `https://${host}` : "http://localhost:3000");
