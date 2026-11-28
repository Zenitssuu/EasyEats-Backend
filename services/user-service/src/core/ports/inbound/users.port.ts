import type { Role, User } from '../../domains/user.domain';

export type UsersServicePort = {
  syncFromToken(input: { subject: string; email?: string; name?: string }): Promise<{ user: User; created: boolean }>;
  getMe(subject: string): Promise<User>;
  updateProfile(subject: string, patch: { fullName?: string | null; phone?: string | null }): Promise<User>;
  grantRole(callerSubject: string, targetUserId: string, role: Role): Promise<User>;
};
