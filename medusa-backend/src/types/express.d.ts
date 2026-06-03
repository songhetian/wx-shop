import { Request } from 'express';

export interface UserContext {
  id: string;
  email: string;
  isInternal?: boolean;
  roles?: string[];
  permissions?: string[];
  customer_id?: string;
  userId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: UserContext;
    }
  }
}

// Helper function to safely get user context
export function getUserContext(req: Request): UserContext | undefined {
  return req.user as UserContext | undefined;
}

// Helper function to get user ID
export function getUserId(req: Request): string | undefined {
  return req.user?.id || req.user?.userId || req.user?.customer_id;
}
