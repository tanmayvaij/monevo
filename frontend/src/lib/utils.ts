import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const getAccountLogo = (name: string) => {
  if (!name) return null;
  const lower = name.toLowerCase();
  if (lower.includes('stable money')) return '/bank_icons/stable_money.png';
  if (lower.includes('suryoday')) return '/bank_icons/suryoday.png';
  if (lower.includes('sbi gold')) return '/mutualfund_icons/sbi_gold_direct_plan_growth.webp';
  if (lower.includes('parag')) return '/mutualfund_icons/parag_parikh.png';
  if (lower.includes('uti')) return '/mutualfund_icons/uti_nifty_50.png';
  if (lower.includes('motilal')) return '/mutualfund_icons/motilal_oswal.jpeg';
  if (lower.includes('groww')) return '/mutualfund_icons/groww.webp';
  if (lower.includes('icici')) return '/bank_icons/icici.png';
  if (lower.includes('slice')) return '/bank_icons/slice.png';
  if (lower.includes('hdfc')) return 'https://logo.clearbit.com/hdfcbank.com';
  if (lower.includes('sbi') || lower.includes('state bank')) return 'https://logo.clearbit.com/onlinesbi.sbi';
  if (lower.includes('amazon')) return '/bank_icons/amazon.png';
  if (lower.includes('axis')) return 'https://logo.clearbit.com/axisbank.com';
  if (lower.includes('kotak')) return 'https://logo.clearbit.com/kotak.com';
  if (lower.includes('paytm')) return 'https://logo.clearbit.com/paytm.com';
  if (lower.includes('jupiter')) return 'https://logo.clearbit.com/jupiter.money';
  if (lower.includes('fi')) return 'https://logo.clearbit.com/fi.money';
  if (lower.includes('cred')) return 'https://logo.clearbit.com/cred.club';
  if (lower.includes('onecard')) return 'https://logo.clearbit.com/getonecard.app';
  if (lower.includes('swiggy')) return 'https://logo.clearbit.com/swiggy.com';
  if (lower.includes('zomato')) return 'https://logo.clearbit.com/zomato.com';
  if (lower.includes('zoho')) return 'https://logo.clearbit.com/zoho.com';
  return null;
};
