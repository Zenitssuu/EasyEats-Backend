import type { User } from '../../domains/user.domain';

export type UsersRepositoryPort = {
  findBySubject(subject: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  insert(user: User): Promise<User>;
  update(user: User): Promise<User>;
};
