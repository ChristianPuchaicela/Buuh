import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../infrastructure/database/entities/user.entity';
import { IUserRepository } from '../../domain/repositories/user.repository.interface';

@Injectable()
export class TypeOrmUserRepository implements IUserRepository {
  constructor(
    @InjectRepository(User)
    private readonly typeOrmRepo: Repository<User>,
  ) {}

 async findByEmail(email: string): Promise<User | null> {
    return this.typeOrmRepo.findOne({ 
        where: { email },
        // IMPORTANTE: Forzamos a traer el password solo para autenticación
        select: ['id', 'email', 'password_hash', 'full_name', 'role'] 
    });
  }

  async findById(id: string): Promise<User | null> {
    return this.typeOrmRepo.findOne({ where: { id }, select: ['id', 'email', 'role'] });
  }

  async create(user: Partial<User>): Promise<User> {
    const newUser = this.typeOrmRepo.create(user);
    return this.typeOrmRepo.save(newUser);

  }

  async update(user: User): Promise<User> {
    return this.typeOrmRepo.save(user);
  }
}