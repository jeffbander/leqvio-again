import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { Users, Building2, UserPlus, Settings, Copy, Check, Stethoscope, MapPin, Plus, Edit2, Trash2 } from "lucide-react";

interface OrganizationMember {
  id: number;
  email: string;
  name: string;
  role: string;
  createdAt: string;
  lastLoginAt?: string;
  tempPassword?: string;
}

interface Organization {
  id: number;
  name: string;
  description?: string;
  slug?: string;
  notificationEmail?: string;
  createdAt: string;
}

interface Provider {
  id: number;
  organizationId: number;
  name: string;
  npi: string;
  taxId: string;
  createdAt: string;
  updatedAt: string;
}

interface PracticeLocation {
  id: number;
  organizationId: number;
  practiceName: string;
  street: string;
  suite?: string;
  city: string;
  state: string;
  zipCode: string;
  createdAt: string;
  updatedAt: string;
}

export default function OrganizationManagement() {
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [editingOrg, setEditingOrg] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [orgDescription, setOrgDescription] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [orgNotificationEmail, setOrgNotificationEmail] = useState("");
  const [lastInviteResult, setLastInviteResult] = useState<{
    tempPassword?: string;
    user: OrganizationMember;
    isExisting: boolean;
    message: string;
  } | null>(null);
  const [copiedPassword, setCopiedPassword] = useState(false);
  
  // Provider state
  const [showProviderForm, setShowProviderForm] = useState(false);
  const [editingProvider, setEditingProvider] = useState<Provider | null>(null);
  const [providerName, setProviderName] = useState("");
  const [providerNpi, setProviderNpi] = useState("");
  const [providerTaxId, setProviderTaxId] = useState("");
  
  // Practice Location state
  const [showLocationForm, setShowLocationForm] = useState(false);
  const [editingLocation, setEditingLocation] = useState<PracticeLocation | null>(null);
  const [locationPracticeName, setLocationPracticeName] = useState("");
  const [locationStreet, setLocationStreet] = useState("");
  const [locationSuite, setLocationSuite] = useState("");
  const [locationCity, setLocationCity] = useState("");
  const [locationState, setLocationState] = useState("");
  const [locationZipCode, setLocationZipCode] = useState("");
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  
  // Check if current user is owner
  const isOwner = user?.role === 'owner';

  // Fetch organization details
  const { data: organization, isLoading: orgLoading } = useQuery<Organization>({
    queryKey: ["/api/organization"],
    retry: false,
  });

  // Fetch organization members
  const { data: members = [], isLoading: membersLoading } = useQuery<OrganizationMember[]>({
    queryKey: ["/api/organization/members"],
    retry: false,
  });

  // Fetch providers
  const { data: providers = [], isLoading: providersLoading } = useQuery<Provider[]>({
    queryKey: ["/api/providers"],
    retry: false,
  });

  // Fetch practice locations
  const { data: practiceLocations = [], isLoading: locationsLoading } = useQuery<PracticeLocation[]>({
    queryKey: ["/api/practice-locations"],
    retry: false,
  });

  // Initialize form values when organization data loads
  React.useEffect(() => {
    if (organization) {
      setOrgName(organization.name || "");
      setOrgDescription(organization.description || "");
      setOrgSlug(organization.slug || "");
      setOrgNotificationEmail(organization.notificationEmail || "");
    }
  }, [organization]);

  // Invite user mutation
  const inviteUserMutation = useMutation({
    mutationFn: async (userData: { email: string; name: string }) => {
      console.log("Inviting user:", userData);
      const response = await fetch("/api/organization/invite", {
        method: "POST",
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }
      
      const result = await response.json();
      console.log("Invite response:", result);
      return result;
    },
    onSuccess: (data) => {
      console.log("Invite success:", data);
      queryClient.invalidateQueries({ queryKey: ["/api/organization/members"] });
      setInviteEmail("");
      setInviteName("");
      setLastInviteResult(data);
      setCopiedPassword(false);
      toast({
        title: "Success",
        description: data.message,
      });
    },
    onError: (error: any) => {
      console.error("Invite error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to invite user",
        variant: "destructive",
      });
    },
  });

  // Update organization mutation
  const updateOrgMutation = useMutation({
    mutationFn: async (orgData: { name: string; description: string; slug?: string; notificationEmail?: string | null }) => {
      const response = await fetch("/api/organization", {
        method: "PUT",
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orgData),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }
      
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organization"] });
      setEditingOrg(false);
      toast({
        title: "Success",
        description: "Organization updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update organization",
        variant: "destructive",
      });
    },
  });

  // Remove user mutation
  const removeUserMutation = useMutation({
    mutationFn: async (userId: number) => {
      const response = await fetch(`/api/organization/members/${userId}`, {
        method: "DELETE",
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }
      
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organization/members"] });
      toast({
        title: "Success",
        description: "User removed from organization",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove user",
        variant: "destructive",
      });
    },
  });

  // Provider mutations
  const createProviderMutation = useMutation({
    mutationFn: async (providerData: { name: string; npi: string; taxId: string }) => {
      const response = await apiRequest("POST", "/api/providers", providerData);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/providers"] });
      setShowProviderForm(false);
      resetProviderForm();
      toast({
        title: "Success",
        description: "Provider created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create provider",
        variant: "destructive",
      });
    },
  });

  const updateProviderMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: { name: string; npi: string; taxId: string } }) => {
      const response = await apiRequest("PUT", `/api/providers/${id}`, data);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/providers"] });
      setEditingProvider(null);
      setShowProviderForm(false);
      resetProviderForm();
      toast({
        title: "Success",
        description: "Provider updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update provider",
        variant: "destructive",
      });
    },
  });

  const deleteProviderMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/providers/${id}`);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/providers"] });
      toast({
        title: "Success",
        description: "Provider deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete provider",
        variant: "destructive",
      });
    },
  });

  // Practice Location mutations
  const createLocationMutation = useMutation({
    mutationFn: async (locationData: { practiceName: string; street: string; suite?: string; city: string; state: string; zipCode: string }) => {
      const response = await apiRequest("POST", "/api/practice-locations", locationData);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/practice-locations"] });
      setShowLocationForm(false);
      resetLocationForm();
      toast({
        title: "Success",
        description: "Practice location created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create practice location",
        variant: "destructive",
      });
    },
  });

  const updateLocationMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: { practiceName: string; street: string; suite?: string; city: string; state: string; zipCode: string } }) => {
      const response = await apiRequest("PUT", `/api/practice-locations/${id}`, data);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/practice-locations"] });
      setEditingLocation(null);
      setShowLocationForm(false);
      resetLocationForm();
      toast({
        title: "Success",
        description: "Practice location updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update practice location",
        variant: "destructive",
      });
    },
  });

  const deleteLocationMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/practice-locations/${id}`);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/practice-locations"] });
      toast({
        title: "Success",
        description: "Practice location deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete practice location",
        variant: "destructive",
      });
    },
  });

  const handleInviteUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteName.trim()) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }
    inviteUserMutation.mutate({ email: inviteEmail, name: inviteName });
  };

  const copyPasswordToClipboard = async (password: string) => {
    try {
      await navigator.clipboard.writeText(password);
      setCopiedPassword(true);
      toast({
        title: "Copied!",
        description: "Temporary password copied to clipboard",
      });
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to copy password",
        variant: "destructive",
      });
    }
  };

  const handleUpdateOrg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim()) {
      toast({
        title: "Error",
        description: "Organization name is required",
        variant: "destructive",
      });
      return;
    }
    updateOrgMutation.mutate({ 
      name: orgName, 
      description: orgDescription,
      slug: orgSlug || undefined,
      notificationEmail: orgNotificationEmail || null
    });
  };

  const handleRemoveUser = (userId: number, userName: string) => {
    if (confirm(`Are you sure you want to remove ${userName} from the organization?`)) {
      removeUserMutation.mutate(userId);
    }
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'owner': return 'default';
      case 'admin': return 'secondary';
      case 'user': return 'outline';
      default: return 'outline';
    }
  };

  // Provider handlers
  const resetProviderForm = () => {
    setProviderName("");
    setProviderNpi("");
    setProviderTaxId("");
    setEditingProvider(null);
  };

  const handleAddProvider = () => {
    resetProviderForm();
    setShowProviderForm(true);
  };

  const handleEditProvider = (provider: Provider) => {
    setEditingProvider(provider);
    setProviderName(provider.name);
    setProviderNpi(provider.npi);
    setProviderTaxId(provider.taxId);
    setShowProviderForm(true);
  };

  const handleSubmitProvider = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!providerName.trim() || !providerNpi.trim() || !providerTaxId.trim()) {
      toast({
        title: "Error",
        description: "All fields are required",
        variant: "destructive",
      });
      return;
    }

    if (providerNpi.length !== 10 || !/^\d+$/.test(providerNpi)) {
      toast({
        title: "Error",
        description: "NPI must be exactly 10 digits",
        variant: "destructive",
      });
      return;
    }

    if (providerTaxId.length !== 9 || !/^\d+$/.test(providerTaxId)) {
      toast({
        title: "Error",
        description: "Tax ID must be exactly 9 digits",
        variant: "destructive",
      });
      return;
    }

    const providerData = {
      name: providerName,
      npi: providerNpi,
      taxId: providerTaxId,
    };

    if (editingProvider) {
      updateProviderMutation.mutate({ id: editingProvider.id, data: providerData });
    } else {
      createProviderMutation.mutate(providerData);
    }
  };

  const handleDeleteProvider = (provider: Provider) => {
    if (confirm(`Are you sure you want to delete provider "${provider.name}"?`)) {
      deleteProviderMutation.mutate(provider.id);
    }
  };

  const handleCancelProvider = () => {
    setShowProviderForm(false);
    resetProviderForm();
  };

  // Practice Location handlers
  const resetLocationForm = () => {
    setLocationPracticeName("");
    setLocationStreet("");
    setLocationSuite("");
    setLocationCity("");
    setLocationState("");
    setLocationZipCode("");
    setEditingLocation(null);
  };

  const handleAddLocation = () => {
    resetLocationForm();
    setShowLocationForm(true);
  };

  const handleEditLocation = (location: PracticeLocation) => {
    setEditingLocation(location);
    setLocationPracticeName(location.practiceName);
    setLocationStreet(location.street);
    setLocationSuite(location.suite || "");
    setLocationCity(location.city);
    setLocationState(location.state);
    setLocationZipCode(location.zipCode);
    setShowLocationForm(true);
  };

  const handleSubmitLocation = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!locationPracticeName.trim() || !locationStreet.trim() || !locationCity.trim() || !locationState.trim() || !locationZipCode.trim()) {
      toast({
        title: "Error",
        description: "All fields except Suite/Unit are required",
        variant: "destructive",
      });
      return;
    }

    const locationData = {
      practiceName: locationPracticeName,
      street: locationStreet,
      suite: locationSuite || undefined,
      city: locationCity,
      state: locationState,
      zipCode: locationZipCode,
    };

    if (editingLocation) {
      updateLocationMutation.mutate({ id: editingLocation.id, data: locationData });
    } else {
      createLocationMutation.mutate(locationData);
    }
  };

  const handleDeleteLocation = (location: PracticeLocation) => {
    if (confirm(`Are you sure you want to delete practice location "${location.practiceName}"?`)) {
      deleteLocationMutation.mutate(location.id);
    }
  };

  const handleCancelLocation = () => {
    setShowLocationForm(false);
    resetLocationForm();
  };

  if (orgLoading) {
    return (
      <div className="container mx-auto py-6">
        <div className="text-center">Loading organization details...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center gap-2">
        <Building2 className="h-6 w-6" />
        <h1 className="text-3xl font-bold">Organization Management</h1>
      </div>

      {/* Organization Details */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Organization Details
              </CardTitle>
              <CardDescription>
                Manage your organization information
              </CardDescription>
            </div>
            <Button
              variant="outline"
              onClick={() => setEditingOrg(!editingOrg)}
            >
              {editingOrg ? "Cancel" : "Edit"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {editingOrg ? (
            <form onSubmit={handleUpdateOrg} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="orgName">Organization Name</Label>
                <Input
                  id="orgName"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Enter organization name"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="orgDescription">Description</Label>
                <Textarea
                  id="orgDescription"
                  value={orgDescription}
                  onChange={(e) => setOrgDescription(e.target.value)}
                  placeholder="Describe your organization"
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="orgSlug">Public Intake URL Slug</Label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">/intake/</span>
                  <Input
                    id="orgSlug"
                    value={orgSlug}
                    onChange={(e) => setOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                    placeholder="your-organization"
                    className="flex-1"
                    data-testid="input-org-slug"
                  />
                </div>
                <p className="text-xs text-gray-500">
                  This creates a public form at: {window.location.origin}/intake/{orgSlug || 'your-organization'}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="orgNotificationEmail">Notification Email (Optional)</Label>
                <Input
                  id="orgNotificationEmail"
                  type="email"
                  value={orgNotificationEmail}
                  onChange={(e) => setOrgNotificationEmail(e.target.value)}
                  placeholder="notifications@yourpractice.com"
                  data-testid="input-notification-email"
                />
                <p className="text-xs text-gray-500">
                  Receive notifications when patients submit forms via the public intake. If not set, all organization owners will be notified.
                </p>
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={updateOrgMutation.isPending}>
                  {updateOrgMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setEditingOrg(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-medium">Name</Label>
                <p className="text-lg">{organization?.name || "No name set"}</p>
              </div>
              <div>
                <Label className="text-sm font-medium">Description</Label>
                <p className="text-gray-600">{organization?.description || "No description provided"}</p>
              </div>
              <div>
                <Label className="text-sm font-medium">Public Intake URL</Label>
                {organization?.slug ? (
                  <div className="flex items-center gap-2">
                    <a 
                      href={`https://leqvio.site/intake/${organization.slug}`} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      https://leqvio.site/intake/{organization.slug}
                    </a>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(`https://leqvio.site/intake/${organization.slug}`);
                        toast({ title: "Copied!", description: "Public intake URL copied to clipboard" });
                      }}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <p className="text-gray-500 text-sm">Not configured - click Edit to set up</p>
                )}
              </div>
              <div>
                <Label className="text-sm font-medium">Notification Email</Label>
                <p className="text-gray-600">
                  {organization?.notificationEmail || "Not set - all owners will be notified"}
                </p>
              </div>
              <div>
                <Label className="text-sm font-medium">Created</Label>
                <p className="text-sm text-gray-500">
                  {organization?.createdAt ? new Date(organization.createdAt).toLocaleDateString() : "Unknown"}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invite New User */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Invite New User
          </CardTitle>
          <CardDescription>
            Add a new team member to your organization
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleInviteUser} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="inviteEmail">Email Address</Label>
                <Input
                  id="inviteEmail"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="user@example.com"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="inviteName">Full Name</Label>
                <Input
                  id="inviteName"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="John Doe"
                  required
                />
              </div>
            </div>
            <Button type="submit" disabled={inviteUserMutation.isPending}>
              {inviteUserMutation.isPending ? "Inviting..." : "Send Invitation"}
            </Button>
          </form>
          
          {/* Display temporary password for new users */}
          {lastInviteResult && lastInviteResult.tempPassword && (
            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium text-yellow-800">
                    {lastInviteResult.isExisting ? "User Added" : "User Created"}
                  </h4>
                  <p className="text-sm text-yellow-700 mt-1">
                    Temporary password for {lastInviteResult.user.email}:
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <code className="px-2 py-1 bg-yellow-100 text-yellow-900 rounded font-mono">
                      {lastInviteResult.tempPassword}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copyPasswordToClipboard(lastInviteResult.tempPassword!)}
                      disabled={copiedPassword}
                    >
                      {copiedPassword ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      {copiedPassword ? "Copied" : "Copy"}
                    </Button>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setLastInviteResult(null)}
                >
                  ×
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Organization Members */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Organization Members ({members.length})
          </CardTitle>
          <CardDescription>
            Manage users in your organization
          </CardDescription>
        </CardHeader>
        <CardContent>
          {membersLoading ? (
            <div className="text-center py-4">Loading members...</div>
          ) : members.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No members found. Invite some users to get started!
            </div>
          ) : (
            <div className="space-y-4">
              {members.map((member: OrganizationMember, index: number) => (
                <div key={member.id}>
                  <div className="flex items-center justify-between p-4 rounded-lg border">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <div>
                          <h3 className="font-medium">{member.name}</h3>
                          <p className="text-sm text-gray-500">{member.email}</p>
                        </div>
                        <Badge variant={getRoleBadgeVariant(member.role)}>
                          {member.role}
                        </Badge>
                      </div>
                      <div className="mt-2 text-xs text-gray-400">
                        Joined: {new Date(member.createdAt).toLocaleDateString()}
                        {member.lastLoginAt && (
                          <span className="ml-4">
                            Last login: {new Date(member.lastLoginAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      {/* Show temporary password if user hasn't logged in yet */}
                      {member.tempPassword && !member.lastLoginAt && (
                        <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <p className="text-sm text-yellow-700 font-medium">
                                Temporary Password:
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <code className="px-2 py-1 bg-yellow-100 text-yellow-900 rounded text-sm font-mono">
                                  {member.tempPassword}
                                </code>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => copyPasswordToClipboard(member.tempPassword!)}
                                  disabled={copiedPassword}
                                  className="h-6 px-2"
                                >
                                  {copiedPassword ? (
                                    <Check className="h-3 w-3" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                    {member.role !== 'owner' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRemoveUser(member.id, member.name)}
                        disabled={removeUserMutation.isPending}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  {index < members.length - 1 && <Separator />}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Providers (Ordering MDs) */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Stethoscope className="h-5 w-5" />
                Providers (Ordering MDs) ({providers.length})
              </CardTitle>
              <CardDescription>
                {isOwner 
                  ? "Manage ordering physicians for your organization" 
                  : "View ordering physicians (owner-only management)"}
              </CardDescription>
            </div>
            {isOwner && !showProviderForm && (
              <Button 
                onClick={handleAddProvider}
                data-testid="button-add-provider"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Provider
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {showProviderForm && isOwner && (
            <form onSubmit={handleSubmitProvider} className="mb-6 p-4 border rounded-lg bg-gray-50">
              <h3 className="font-semibold mb-4">
                {editingProvider ? "Edit Provider" : "Add New Provider"}
              </h3>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="providerName">Provider Name</Label>
                  <Input
                    id="providerName"
                    data-testid="input-provider-name"
                    value={providerName}
                    onChange={(e) => setProviderName(e.target.value)}
                    placeholder="Dr. John Smith"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="providerNpi">NPI (10 digits)</Label>
                    <Input
                      id="providerNpi"
                      data-testid="input-provider-npi"
                      value={providerNpi}
                      onChange={(e) => setProviderNpi(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="1234567890"
                      maxLength={10}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="providerTaxId">Tax ID (9 digits)</Label>
                    <Input
                      id="providerTaxId"
                      data-testid="input-provider-tax-id"
                      value={providerTaxId}
                      onChange={(e) => setProviderTaxId(e.target.value.replace(/\D/g, '').slice(0, 9))}
                      placeholder="123456789"
                      maxLength={9}
                      required
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button 
                    type="submit" 
                    data-testid="button-save-provider"
                    disabled={createProviderMutation.isPending || updateProviderMutation.isPending}
                  >
                    {editingProvider ? "Update Provider" : "Create Provider"}
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    data-testid="button-cancel-provider"
                    onClick={handleCancelProvider}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </form>
          )}

          {providersLoading ? (
            <div className="text-center py-4">Loading providers...</div>
          ) : providers.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {isOwner 
                ? "No providers found. Add your first provider to get started!"
                : "No providers have been added yet."}
            </div>
          ) : (
            <div className="space-y-4">
              {providers.map((provider: Provider, index: number) => (
                <div key={provider.id}>
                  <div 
                    className="flex items-center justify-between p-4 rounded-lg border"
                    data-testid={`card-provider-${provider.id}`}
                  >
                    <div className="flex-1">
                      <h3 className="font-medium" data-testid={`text-provider-name-${provider.id}`}>
                        {provider.name}
                      </h3>
                      <div className="mt-2 space-y-1 text-sm text-gray-600">
                        <p data-testid={`text-provider-npi-${provider.id}`}>
                          <span className="font-medium">NPI:</span> {provider.npi}
                        </p>
                        <p data-testid={`text-provider-tax-id-${provider.id}`}>
                          <span className="font-medium">Tax ID:</span> {provider.taxId}
                        </p>
                      </div>
                    </div>
                    {isOwner && (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          data-testid={`button-edit-provider-${provider.id}`}
                          onClick={() => handleEditProvider(provider)}
                        >
                          <Edit2 className="h-4 w-4 mr-1" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          data-testid={`button-delete-provider-${provider.id}`}
                          onClick={() => handleDeleteProvider(provider)}
                          disabled={deleteProviderMutation.isPending}
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          Delete
                        </Button>
                      </div>
                    )}
                  </div>
                  {index < providers.length - 1 && <Separator />}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Practice Locations */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Practice Locations ({practiceLocations.length})
              </CardTitle>
              <CardDescription>
                {isOwner 
                  ? "Manage practice locations for your organization" 
                  : "View practice locations (owner-only management)"}
              </CardDescription>
            </div>
            {isOwner && !showLocationForm && (
              <Button 
                onClick={handleAddLocation}
                data-testid="button-add-location"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Location
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {showLocationForm && isOwner && (
            <form onSubmit={handleSubmitLocation} className="mb-6 p-4 border rounded-lg bg-gray-50">
              <h3 className="font-semibold mb-4">
                {editingLocation ? "Edit Practice Location" : "Add New Practice Location"}
              </h3>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="locationPracticeName">Practice Name</Label>
                  <Input
                    id="locationPracticeName"
                    data-testid="input-location-practice-name"
                    value={locationPracticeName}
                    onChange={(e) => setLocationPracticeName(e.target.value)}
                    placeholder="Main Medical Center"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="locationStreet">Street Address</Label>
                    <Input
                      id="locationStreet"
                      data-testid="input-location-street"
                      value={locationStreet}
                      onChange={(e) => setLocationStreet(e.target.value)}
                      placeholder="123 Main St"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="locationSuite">Suite/Unit (Optional)</Label>
                    <Input
                      id="locationSuite"
                      data-testid="input-location-suite"
                      value={locationSuite}
                      onChange={(e) => setLocationSuite(e.target.value)}
                      placeholder="Suite 200"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="locationCity">City</Label>
                    <Input
                      id="locationCity"
                      data-testid="input-location-city"
                      value={locationCity}
                      onChange={(e) => setLocationCity(e.target.value)}
                      placeholder="New York"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="locationState">State</Label>
                    <Input
                      id="locationState"
                      data-testid="input-location-state"
                      value={locationState}
                      onChange={(e) => setLocationState(e.target.value)}
                      placeholder="NY"
                      maxLength={2}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="locationZipCode">ZIP Code</Label>
                    <Input
                      id="locationZipCode"
                      data-testid="input-location-zip-code"
                      value={locationZipCode}
                      onChange={(e) => setLocationZipCode(e.target.value)}
                      placeholder="10001"
                      required
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button 
                    type="submit" 
                    data-testid="button-save-location"
                    disabled={createLocationMutation.isPending || updateLocationMutation.isPending}
                  >
                    {editingLocation ? "Update Location" : "Create Location"}
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    data-testid="button-cancel-location"
                    onClick={handleCancelLocation}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </form>
          )}

          {locationsLoading ? (
            <div className="text-center py-4">Loading practice locations...</div>
          ) : practiceLocations.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {isOwner 
                ? "No practice locations found. Add your first location to get started!"
                : "No practice locations have been added yet."}
            </div>
          ) : (
            <div className="space-y-4">
              {practiceLocations.map((location: PracticeLocation, index: number) => (
                <div key={location.id}>
                  <div 
                    className="flex items-center justify-between p-4 rounded-lg border"
                    data-testid={`card-location-${location.id}`}
                  >
                    <div className="flex-1">
                      <h3 className="font-medium" data-testid={`text-location-practice-name-${location.id}`}>
                        {location.practiceName}
                      </h3>
                      <div className="mt-2 space-y-1 text-sm text-gray-600">
                        <p data-testid={`text-location-address-${location.id}`}>
                          {location.street}
                          {location.suite && `, ${location.suite}`}
                        </p>
                        <p data-testid={`text-location-city-state-zip-${location.id}`}>
                          {location.city}, {location.state} {location.zipCode}
                        </p>
                      </div>
                    </div>
                    {isOwner && (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          data-testid={`button-edit-location-${location.id}`}
                          onClick={() => handleEditLocation(location)}
                        >
                          <Edit2 className="h-4 w-4 mr-1" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          data-testid={`button-delete-location-${location.id}`}
                          onClick={() => handleDeleteLocation(location)}
                          disabled={deleteLocationMutation.isPending}
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          Delete
                        </Button>
                      </div>
                    )}
                  </div>
                  {index < practiceLocations.length - 1 && <Separator />}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}