import packageJson from "../../package.json";

const currentYear = new Date().getFullYear();

export const APP_CONFIG = {
  name: "EasyDebt",
  version: packageJson.version,
  copyright: `© ${currentYear}, EasyDebt.`,
  /** Public demo shop opened from the landing and login pages. */
  demoUrl: "https://easy-debt-8xhz.vercel.app/",
  meta: {
    title: "EasyDebt",
    description: "EasyDebt - Debt Management System",
  },
};
