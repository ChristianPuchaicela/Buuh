import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';

// 👇 IMPORTANTE: Usamos "../" porque estamos dentro de la carpeta scripts
import { AppModule } from '../app.module';
import { ShippingRate } from '../infrastructure/database/entities/shipping-rate.entity';
import { ECUADOR_SHIPPING_RATES } from '../infrastructure/database/seeders/shipping-rates.seeder';

async function seedDatabase() {
  const app = await NestFactory.create(AppModule);
  const dataSource = app.get(DataSource);

  try {
    console.log('🚚 Iniciando seed de tarifas de envío...');

    const repository = dataSource.getRepository(ShippingRate);

    // 1. Limpiar tarifas existentes para evitar duplicados
    await repository.delete({});
    console.log('✓ Tarifas previas eliminadas');

    // 2. Preparar los datos
    const ratesToInsert = ECUADOR_SHIPPING_RATES.map((rate) =>
      repository.create({
        province: rate.province,
        city: rate.city,
        cost: rate.cost,
        is_active: true,
      })
    );

    // 3. Guardar en Base de Datos
    await repository.save(ratesToInsert);
    console.log(`✓ ${ratesToInsert.length} tarifas de envío insertadas exitosamente`);

    console.log('\nSeed completado 🎉');
  } catch (error) {
    console.error('❌ Error en el seed:', error);
  } finally {
    await app.close();
  }
}

seedDatabase();