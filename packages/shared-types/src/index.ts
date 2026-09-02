export type UserRole = 'user' | 'admin' | 'super_admin' | 'vendor';

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  isVerified?: boolean;
  loyaltyPoints?: number;
  loyaltyTier?: string;
  totalSpent?: number;
  birthday?: string;
  isTwoFactorEnabled?: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export const beautyShared = {};

