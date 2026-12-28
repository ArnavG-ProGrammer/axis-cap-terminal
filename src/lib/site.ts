/** Public address of the site. Set NEXT_PUBLIC_SITE_URL once a custom domain works. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://axis-cap-terminal.vercel.app";

/** Optional public contact address. Without it, pages point to the Support button. */
export const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
