import { ShippingService } from './shipping.service';

describe('ShippingService', () => {
  let service: ShippingService;
  let shippingRepository: { find: jest.Mock; findOne: jest.Mock };

  beforeEach(() => {
    shippingRepository = { find: jest.fn(), findOne: jest.fn() };
    service = new ShippingService(shippingRepository as any);
  });

  describe('getProvinces', () => {
    it('returns unique, alphabetically sorted provinces from active rates', async () => {
      shippingRepository.find.mockResolvedValue([
        { province: 'Pichincha', city: 'Quito' },
        { province: 'Guayas', city: 'Guayaquil' },
        { province: 'Pichincha', city: 'Cayambe' },
      ]);

      const result = await service.getProvinces();

      expect(shippingRepository.find).toHaveBeenCalledWith({ where: { is_active: true } });
      expect(result).toEqual(['Guayas', 'Pichincha']);
    });
  });

  describe('getCitiesByProvince', () => {
    it('returns unique, sorted cities for the given province', async () => {
      shippingRepository.find.mockResolvedValue([
        { province: 'Pichincha', city: 'Quito' },
        { province: 'Pichincha', city: 'Cayambe' },
        { province: 'Pichincha', city: 'Quito' },
      ]);

      const result = await service.getCitiesByProvince('Pichincha');

      expect(shippingRepository.find).toHaveBeenCalledWith({
        where: { province: 'Pichincha', is_active: true },
      });
      expect(result).toEqual(['Cayambe', 'Quito']);
    });
  });

  describe('getShippingCost', () => {
    it('returns the cost as a number when a rate exists', async () => {
      shippingRepository.findOne.mockResolvedValue({ cost: '5.50' });

      const result = await service.getShippingCost('Pichincha', 'Quito');

      expect(result).toBe(5.5);
    });

    it('returns null when there is no active rate for that destination', async () => {
      shippingRepository.findOne.mockResolvedValue(null);

      const result = await service.getShippingCost('Pichincha', 'Zona sin cobertura');

      expect(result).toBeNull();
    });
  });
});
