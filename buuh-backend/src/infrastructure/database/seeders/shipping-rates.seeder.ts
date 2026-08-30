// Provincias y Cantones del Ecuador con tarifas de envío estimadas
export const ECUADOR_SHIPPING_RATES = [
  // AZUAY
  { province: 'Azuay', city: 'Cuenca', cost: 5.00 },
  { province: 'Azuay', city: 'Gualaceo', cost: 6.50 },
  { province: 'Azuay', city: 'Paute', cost: 6.50 },
  { province: 'Azuay', city: 'Girón', cost: 7.00 },
  
  // BOLÍVAR
  { province: 'Bolívar', city: 'Guaranda', cost: 7.50 },
  { province: 'Bolívar', city: 'Chillanes', cost: 8.00 },
  { province: 'Bolívar', city: 'San Miguel', cost: 8.50 },
  
  // CAÑAR
  { province: 'Cañar', city: 'Azogues', cost: 6.00 },
  { province: 'Cañar', city: 'La Troncal', cost: 6.50 },
  { province: 'Cañar', city: 'Biblián', cost: 7.00 },
  
  // CARCHI
  { province: 'Carchi', city: 'Tulcán', cost: 8.00 },
  { province: 'Carchi', city: 'Ibarra', cost: 8.50 },
  { province: 'Carchi', city: 'Huaca', cost: 9.00 },
  
  // CHIMBORAZO
  { province: 'Chimborazo', city: 'Riobamba', cost: 6.50 },
  { province: 'Chimborazo', city: 'Guaranda', cost: 7.00 },
  { province: 'Chimborazo', city: 'Latacunga', cost: 7.50 },
  
  // COTOPAXI
  { province: 'Cotopaxi', city: 'Latacunga', cost: 6.00 },
  { province: 'Cotopaxi', city: 'La Maná', cost: 6.50 },
  { province: 'Cotopaxi', city: 'Saquisilí', cost: 7.00 },
  
  // EL ORO
  { province: 'El Oro', city: 'Machala', cost: 7.00 },
  { province: 'El Oro', city: 'Huaquillas', cost: 8.00 },
  { province: 'El Oro', city: 'Pasaje', cost: 7.50 },
  
  // ESMERALDAS
  { province: 'Esmeraldas', city: 'Esmeraldas', cost: 8.50 },
  { province: 'Esmeraldas', city: 'Atacames', cost: 9.00 },
  { province: 'Esmeraldas', city: 'Muisne', cost: 9.50 },
  
  // GALÁPAGOS
  { province: 'Galápagos', city: 'Puerto Baquerizo Moreno', cost: 20.00 },
  { province: 'Galápagos', city: 'Puerto Ayora', cost: 20.00 },
  
  // GUAYAS
  { province: 'Guayas', city: 'Guayaquil', cost: 4.50 },
  { province: 'Guayas', city: 'Daule', cost: 5.00 },
  { province: 'Guayas', city: 'Durán', cost: 5.00 },
  { province: 'Guayas', city: 'Milagro', cost: 5.50 },
  { province: 'Guayas', city: 'Playas', cost: 6.00 },
  
  // IMBABURA
  { province: 'Imbabura', city: 'Ibarra', cost: 7.50 },
  { province: 'Imbabura', city: 'Otavalo', cost: 8.00 },
  { province: 'Imbabura', city: 'Cotacachi', cost: 8.50 },
  
  // LOJA
  { province: 'Loja', city: 'Loja', cost: 8.50 },
  { province: 'Loja', city: 'Catamayo', cost: 9.00 },
  { province: 'Loja', city: 'Macará', cost: 9.50 },
  
  // LOS RÍOS
  { province: 'Los Ríos', city: 'Babahoyo', cost: 5.50 },
  { province: 'Los Ríos', city: 'Quevedo', cost: 6.00 },
  { province: 'Los Ríos', city: 'Vinces', cost: 6.50 },
  
  // MANABÍ
  { province: 'Manabí', city: 'Portoviejo', cost: 6.00 },
  { province: 'Manabí', city: 'Manta', cost: 6.50 },
  { province: 'Manabí', city: 'Montecristi', cost: 7.00 },
  
  // MORONA SANTIAGO
  { province: 'Morona Santiago', city: 'Macas', cost: 10.00 },
  { province: 'Morona Santiago', city: 'Gualaquiza', cost: 11.00 },
  { province: 'Morona Santiago', city: 'Limón Indanza', cost: 11.50 },
  
  // NAPO
  { province: 'Napo', city: 'Tena', cost: 9.00 },
  { province: 'Napo', city: 'Archidona', cost: 9.50 },
  { province: 'Napo', city: 'Puyo', cost: 10.00 },
  
  // ORELLANA
  { province: 'Orellana', city: 'Francisco de Orellana', cost: 11.00 },
  { province: 'Orellana', city: 'Coca', cost: 11.50 },
  
  // PASTAZA
  { province: 'Pastaza', city: 'Puyo', cost: 10.00 },
  { province: 'Pastaza', city: 'Mera', cost: 10.50 },
  
  // PICHINCHA
  { province: 'Pichincha', city: 'Quito', cost: 3.50 },
  { province: 'Pichincha', city: 'Cayambe', cost: 5.00 },
  { province: 'Pichincha', city: 'Machachi', cost: 5.50 },
  { province: 'Pichincha', city: 'San Miguel de Los Bancos', cost: 6.50 },
  
  // SANTA ELENA
  { province: 'Santa Elena', city: 'Santa Elena', cost: 6.50 },
  { province: 'Santa Elena', city: 'Salinas', cost: 7.00 },
  { province: 'Santa Elena', city: 'La Libertad', cost: 6.75 },
  
  // SANTO DOMINGO DE LOS TSÁCHILAS
  { province: 'Santo Domingo de los Tsáchilas', city: 'Santo Domingo', cost: 6.00 },
  
  // SUCUMBÍOS
  { province: 'Sucumbíos', city: 'Nueva Loja', cost: 11.50 },
  { province: 'Sucumbíos', city: 'Lago Agrio', cost: 12.00 },
  
  // TUNGURAHUA
  { province: 'Tungurahua', city: 'Ambato', cost: 6.00 },
  { province: 'Tungurahua', city: 'Latacunga', cost: 6.50 },
  { province: 'Tungurahua', city: 'Baños', cost: 7.50 },
  
  // ZAMORA CHINCHIPE
  { province: 'Zamora Chinchipe', city: 'Zamora', cost: 9.50 },
  { province: 'Zamora Chinchipe', city: 'Yantzaza', cost: 10.00 },
];
