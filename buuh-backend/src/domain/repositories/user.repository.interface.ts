import { User } from '../../infrastructure/database/entities/user.entity';

export abstract class IUserRepository {
  abstract findByEmail(email: string): Promise<User | null>;
  // Para validar cada petición con el rol actual (spec 016).
  abstract findById(id: string): Promise<User | null>;
  abstract create(user: Partial<User>): Promise<User>;
  // NUEVO: Para guardar cambios de bloqueo/intentos
  abstract update(user: User): Promise<User>; 
}