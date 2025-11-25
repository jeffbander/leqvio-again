import { clerkMiddleware, requireAuth as clerkRequireAuth, getAuth, clerkClient } from "@clerk/express";
import { storage } from "./storage";
import type { Request, Response, NextFunction } from "express";

export function createClerkMiddleware() {
  return clerkMiddleware({
    publishableKey: process.env.CLERK_PUBLISHABLE_KEY,
    secretKey: process.env.CLERK_SECRET_KEY,
  });
}

export { getAuth, clerkClient };

// Helper function to get user ID from Clerk-authenticated request
export function getUserIdFromRequest(req: Request): number | null {
  // First try to get from dbUser (set by linkClerkUserToAccount middleware)
  const dbUser = (req as any).dbUser;
  if (dbUser?.id) {
    return dbUser.id;
  }
  
  // Fallback to session for backwards compatibility during transition
  const sessionUserId = (req.session as any)?.userId;
  if (sessionUserId) {
    return sessionUserId;
  }
  
  return null;
}

export interface ClerkAuthRequest extends Request {
  auth?: {
    userId: string | null;
    sessionId: string | null;
  };
}

export async function linkClerkUserToAccount(req: ClerkAuthRequest, res: Response, next: NextFunction) {
  try {
    const auth = getAuth(req);
    
    // If no auth or user ID, just continue
    if (!auth?.userId) {
      return next();
    }

    const clerkUserId = auth.userId;
    
    // First check if user is already linked in our database
    let dbUser = await storage.getUserByClerkId(clerkUserId);
    
    if (dbUser) {
      // User already linked, just attach to request and continue
      (req as any).dbUser = dbUser;
      return next();
    }
    
    // Need to fetch Clerk user details for linking/creation
    let clerkUser;
    try {
      clerkUser = await clerkClient.users.getUser(clerkUserId);
    } catch (clerkError) {
      console.error("Error fetching Clerk user:", clerkError);
      return next();
    }
    
    const userEmail = clerkUser.emailAddresses[0]?.emailAddress?.toLowerCase();

    if (!userEmail) {
      console.error("No email found for Clerk user");
      return next();
    }

    // Try to find existing user by email (case-insensitive lookup in storage)
    dbUser = await storage.getUserByEmail(userEmail);
    
    if (dbUser && !dbUser.clerkUserId) {
      // Link existing user to Clerk
      await storage.linkClerkUser(dbUser.id, clerkUserId);
    } else if (!dbUser) {
      // Create new user
      dbUser = await storage.createUser({
        email: userEmail,
        name: clerkUser.firstName && clerkUser.lastName 
          ? `${clerkUser.firstName} ${clerkUser.lastName}` 
          : clerkUser.firstName || userEmail,
        clerkUserId: clerkUserId,
      });
      
      const defaultOrg = await storage.createOrganization({
        name: `${clerkUser.firstName || 'User'}'s Organization`,
        description: 'Created via Clerk authentication',
      });
      
      await storage.addOrganizationMember({
        userId: dbUser.id,
        organizationId: defaultOrg.id,
        role: 'owner',
      });
      
      await storage.updateUser(dbUser.id, {
        currentOrganizationId: defaultOrg.id,
      });
    }

    if (dbUser) {
      await storage.updateUserLastLogin(dbUser.id);
      (req as any).dbUser = dbUser;
    }
    
    next();
  } catch (error) {
    console.error("Error linking Clerk user:", error);
    next();
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const auth = getAuth(req);
  
  if (!auth?.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  
  next();
}

export async function getUserFromClerk(req: ClerkAuthRequest) {
  const auth = getAuth(req);
  
  if (!auth?.userId) {
    return null;
  }

  try {
    const dbUser = await storage.getUserByClerkId(auth.userId);
    
    if (!dbUser) {
      return null;
    }

    const currentOrg = await storage.getUserCurrentOrganization(dbUser.id);
    
    return {
      id: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      organizationId: dbUser.currentOrganizationId,
      role: currentOrg?.role || 'user',
      createdAt: dbUser.createdAt,
      lastLoginAt: dbUser.lastLoginAt,
    };
  } catch (error) {
    console.error("Error getting user from Clerk:", error);
    return null;
  }
}
