import { clerkMiddleware, requireAuth as clerkRequireAuth, getAuth, clerkClient } from "@clerk/express";
import { storage } from "./storage";
import type { Request, Response, NextFunction } from "express";

export function createClerkMiddleware() {
  const publishableKey = process.env.CLERK_PUBLISHABLE_KEY;
  const secretKey = process.env.CLERK_SECRET_KEY;
  
  console.log("Clerk Config - Publishable Key exists:", !!publishableKey);
  console.log("Clerk Config - Publishable Key starts with pk_:", publishableKey?.startsWith("pk_"));
  console.log("Clerk Config - Publishable Key length:", publishableKey?.length);
  console.log("Clerk Config - Secret Key exists:", !!secretKey);
  
  return clerkMiddleware({
    publishableKey,
    secretKey,
  });
}

export { getAuth, clerkClient };

export interface ClerkAuthRequest extends Request {
  auth?: {
    userId: string | null;
    sessionId: string | null;
  };
}

export async function linkClerkUserToAccount(req: ClerkAuthRequest, res: Response, next: NextFunction) {
  try {
    const auth = getAuth(req);
    
    if (!auth?.userId) {
      return next();
    }

    const clerkUserId = auth.userId;
    
    const clerkUser = await clerkClient.users.getUser(clerkUserId);
    const userEmail = clerkUser.emailAddresses[0]?.emailAddress;

    if (!userEmail) {
      return res.status(400).json({ error: "No email found for Clerk user" });
    }

    let dbUser = await storage.getUserByClerkId(clerkUserId);
    
    if (!dbUser) {
      dbUser = await storage.getUserByEmail(userEmail);
      
      if (dbUser && !dbUser.clerkUserId) {
        await storage.linkClerkUser(dbUser.id, clerkUserId);
      } else if (!dbUser) {
        dbUser = await storage.createUser({
          email: userEmail,
          name: clerkUser.firstName && clerkUser.lastName 
            ? `${clerkUser.firstName} ${clerkUser.lastName}` 
            : clerkUser.firstName || clerkUser.emailAddresses[0]?.emailAddress || null,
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
    }

    await storage.updateUserLastLogin(dbUser.id);
    
    (req as any).dbUser = dbUser;
    
    next();
  } catch (error) {
    console.error("Error linking Clerk user:", error);
    next(error);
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
