export const formatMoney = (amount: number) => new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS', maximumFractionDigits: 2 }).format(amount);
export const formatNumber = (amount: number) => new Intl.NumberFormat('en-GH').format(amount);
export const todayIso = () => new Date().toISOString().slice(0, 10);
