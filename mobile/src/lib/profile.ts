/** "Complete your profile": the same states list and number rule as the website (web/src/lib/profile.ts). */
export const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi',
  'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
  'Outside India',
] as const;

/** Indian mobile: 10 digits starting 6-9, with or without +91 / 0 / spaces. Returns the 10 digits or null. */
export function tenDigits(raw: string): string | null {
  const m = raw.replace(/[\s\-()]/g, '').match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  return m ? m[1] : null;
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
