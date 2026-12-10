import type { BusinessProfile, IndustryIdentity } from '../domain/models';

export const industryIdentity: IndustryIdentity = {
  id: 'BEVERAGE_WATER_MANUFACTURING',
  packageName: 'drinks-manufacturing',
  displayName: 'Drinks & Water Manufacturing',
};

export const sampleBusinessProfile: BusinessProfile = {
  registeredName: 'Denarius Drinks & Water Manufacturing Ltd',
  tradingName: 'Denarius Drinks & Water',
  businessType: 'Bottled water and beverages',
  email: 'info@denariusdrinks.com',
  phone: '+233 55 169 9010',
  mainPlant: 'Oyarifa, Accra, Ghana',
  tagline: 'Refreshing quality, every day.',
  brandColor: '#1458c8',
};
