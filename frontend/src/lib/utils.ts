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
  if (lower.includes('city union') || lower.includes('salary se') || lower.includes('salaryse') || lower === 'cub' || lower.startsWith('cub ') || lower.endsWith(' cub') || lower.includes(' cub ')) return '/bank_icons/City_Union_Bank.svg';
  if (lower.includes('sbi gold')) return '/mutualfund_icons/sbi_gold_direct_plan_growth.webp';
  if (lower.includes('parag')) return '/mutualfund_icons/parag_parikh.png';
  if (lower.includes('uti')) return '/mutualfund_icons/uti_nifty_50.png';
  if (lower.includes('motilal')) return '/mutualfund_icons/motilal_oswal.jpeg';
  if (lower.includes('groww')) return '/mutualfund_icons/groww.webp';
  if (lower.includes('icici')) return '/bank_icons/icici.png';
  if (lower.includes('hdfc')) return '/bank_icons/hdfc.png';
  if (lower.includes('axis')) return '/bank_icons/axis.png';
  if (lower.includes('kotak')) return '/bank_icons/kotak-mahindra-bank.png';
  if (lower.includes('idfc')) return '/bank_icons/idfc.png';
  if (lower.includes('indusind')) return '/bank_icons/indusind.png';
  if (lower.includes('slice')) return '/bank_icons/slice.png';
  if (lower.includes('sbi') || lower.includes('state bank')) return '/bank_icons/SBI.svg';
  if (lower.includes('au small finance') || lower.includes('au bank') || lower.includes('au sfb') || lower.includes('au credit card') || lower.startsWith('au ') || lower === 'au') return '/bank_icons/AU.jpeg';
  if (lower.includes('unity')) return '/bank_icons/unitySFB.png';
  if (lower.includes('hsbc')) return '/bank_icons/hsbc.jpg';
  if (lower.includes('amazon')) return '/bank_icons/amazon.png';
  if (lower.includes('paytm')) return '/bank_icons/paytm.png';
  if (lower.includes('jupiter')) return '/bank_icons/jupiter.png';
  if (lower.includes('fi')) return '/bank_icons/fi.png';
  if (lower.includes('cred')) return '/bank_icons/cred.png';
  if (lower.includes('onecard')) return '/bank_icons/onecard.png';
  if (lower.includes('swiggy')) return 'https://logo.clearbit.com/swiggy.com';
  if (lower.includes('zomato')) return 'https://logo.clearbit.com/zomato.com';
  if (lower.includes('zoho')) return 'https://logo.clearbit.com/zoho.com';
  return null;
};
