import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useClerk, useUser } from "@clerk/clerk-react";

export interface User {
  id: number;
  email: string;
  name?: string;
  organizationId?: number;
  role?: string;
  createdAt: string;
  lastLoginAt?: string;
}

export function useAuth() {
  const queryClient = useQueryClient();
  const { signOut } = useClerk();
  const { isLoaded: clerkLoaded, isSignedIn } = useUser();

  const { data: user, isLoading, error } = useQuery({
    queryKey: ["/api/auth/user"],
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: clerkLoaded && isSignedIn,
    queryFn: async () => {
      const response = await fetch("/api/auth/user", {
        credentials: "include",
      });
      
      if (response.status === 401) {
        return null;
      }
      
      if (!response.ok) {
        throw new Error("Failed to fetch user");
      }
      
      return response.json();
    },
  });

  const logout = async () => {
    await signOut();
    queryClient.setQueryData(["/api/auth/user"], null);
    queryClient.clear();
  };

  return {
    user: user,
    isLoading: isLoading || !clerkLoaded,
    isAuthenticated: !!user && isSignedIn,
    error,
    logout,
    isLogoutLoading: false,
  };
}