import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Loader2, UserPlus, Trash2, Eye, EyeOff, KeyRound, Users, Building2, Copy } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

const ROLE_LABELS: Record<string, { label: string; className: string }> = {
  admin: { label: "Admin", className: "bg-primary/20 text-primary border-primary/30" },
  staff: { label: "Staff", className: "bg-amber-500/20 text-amber-600 border-amber-500/30" },
  user: { label: "Sponsor", className: "bg-emerald-500/20 text-emerald-600 border-emerald-500/30" },
};

function PasswordInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        type={show ? "text" : "password"}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder ?? "Password"}
        className="pr-9"
      />
      <button type="button" onClick={() => setShow(s => !s)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function SponsorCredentialRow({ sponsor, onEdit }: {
  sponsor: { id: number; legalName: string };
  onEdit: (creds: { id: number; email?: string | null; name?: string | null }) => void;
}) {
  const { data: creds, isLoading } = trpc.sponsorAuth.getCredentials.useQuery({ sponsorCompanyId: sponsor.id });
  const initials = sponsor.legalName.slice(0, 2).toUpperCase();
  return (
    <div className="flex items-center gap-4 px-5 py-4 border-b border-border/50 last:border-0">
      <Avatar className="h-9 w-9 shrink-0">
        <AvatarFallback className="text-xs bg-primary/10 text-primary">{initials}</AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">{sponsor.legalName}</p>
        {isLoading ? (
          <p className="text-xs text-muted-foreground">Loading...</p>
        ) : creds ? (
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <span className="text-xs text-muted-foreground">{creds.email}</span>
            {creds.name && <span className="text-xs text-muted-foreground">· {creds.name}</span>}
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 bg-emerald-50 text-emerald-600 border-emerald-200">Login set</Badge>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground italic">No login credentials set</p>
        )}
      </div>
      <Button size="sm" variant="outline" className="shrink-0 h-8 text-xs"
        onClick={() => onEdit({ id: sponsor.id, email: creds?.email, name: creds?.name })}>
        <KeyRound className="h-3.5 w-3.5 mr-1.5" />
        {creds ? "Update" : "Set Credentials"}
      </Button>
    </div>
  );
}

function SponsorLoginsTab() {
  const { data: sponsors } = trpc.sponsor.list.useQuery({ includeInactive: true });
  const setCredentialsMutation = trpc.sponsorAuth.setCredentials.useMutation({
    onSuccess: () => {
      toast.success("Credentials saved — sponsor can now log in.");
      setCreateOpen(false);
      setEditSponsorId(null);
      setEmail(""); setPassword(""); setName("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [createSponsorId, setCreateSponsorId] = useState<string>("__none__");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [editSponsorId, setEditSponsorId] = useState<number | null>(null);
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editName, setEditName] = useState("");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Set email + password for each sponsor. They log in at <code className="text-xs bg-muted px-1 py-0.5 rounded">/sponsor-login</code>.
        </p>
        <Button size="sm" onClick={() => { setCreateOpen(true); setEmail(""); setPassword(""); setName(""); setCreateSponsorId("__none__"); }}>
          <UserPlus className="h-4 w-4 mr-2" /> Create Login
        </Button>
      </div>
      <Card className="bg-card border-border">
        <CardContent className="p-0">
          {(!sponsors || sponsors.length === 0) ? (
            <div className="py-12 text-center text-muted-foreground">
              <Building2 className="h-10 w-10 mx-auto mb-3 opacity-20" />
              <p>No sponsor companies yet.</p>
            </div>
          ) : sponsors.map(sponsor => (
            <SponsorCredentialRow key={sponsor.id} sponsor={sponsor}
              onEdit={s => { setEditSponsorId(s.id); setEditEmail(s.email ?? ""); setEditPassword(""); setEditName(s.name ?? ""); }} />
          ))}
        </CardContent>
      </Card>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Create Sponsor Login</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Sponsor Company</Label>
              <Select value={createSponsorId} onValueChange={setCreateSponsorId}>
                <SelectTrigger><SelectValue placeholder="Select sponsor..." /></SelectTrigger>
                <SelectContent>
                  {(sponsors ?? []).map(s => <SelectItem key={s.id} value={String(s.id)}>{s.legalName}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Contact Name (optional)</Label>
              <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Jane Smith" />
            </div>
            <div className="space-y-1.5">
              <Label>Email Address</Label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="sponsor@company.com" />
            </div>
            <div className="space-y-1.5">
              <Label>Password</Label>
              <PasswordInput value={password} onChange={setPassword} placeholder="Min 6 characters" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={() => {
              if (createSponsorId === "__none__") { toast.error("Select a sponsor"); return; }
              if (!email.trim()) { toast.error("Email required"); return; }
              if (!password.trim()) { toast.error("Password required"); return; }
              setCredentialsMutation.mutate({ sponsorCompanyId: parseInt(createSponsorId), email: email.trim(), password, name: name.trim() || undefined });
            }} disabled={setCredentialsMutation.isPending}>
              {setCredentialsMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Create Login
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editSponsorId} onOpenChange={open => { if (!open) setEditSponsorId(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><KeyRound className="h-4 w-4" /> Update Credentials</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Contact Name (optional)</Label>
              <Input value={editName} onChange={e => setEditName(e.target.value)} placeholder="e.g. Jane Smith" />
            </div>
            <div className="space-y-1.5">
              <Label>Email Address</Label>
              <Input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>New Password</Label>
              <PasswordInput value={editPassword} onChange={setEditPassword} placeholder="Enter new password to change" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditSponsorId(null)}>Cancel</Button>
            <Button onClick={() => {
              if (!editSponsorId) return;
              if (!editEmail.trim()) { toast.error("Email required"); return; }
              if (!editPassword.trim()) { toast.error("Enter a new password"); return; }
              setCredentialsMutation.mutate({ sponsorCompanyId: editSponsorId, email: editEmail.trim(), password: editPassword, name: editName.trim() || undefined });
            }} disabled={setCredentialsMutation.isPending}>
              {setCredentialsMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AdminStaffTab() {
  const utils = trpc.useUtils();
  const { data: users, isLoading } = trpc.sponsor.listUsers.useQuery();
  const { data: sponsors } = trpc.sponsor.list.useQuery({ includeInactive: false });
  const updateRoleMutation = trpc.sponsor.updateUserRole.useMutation({
    onSuccess: () => { utils.sponsor.listUsers.invalidate(); toast.success("Role updated"); },
    onError: (e: any) => toast.error(e.message),
  });
  const assignSponsorMutation = trpc.sponsor.assignUserToSponsor.useMutation({
    onSuccess: () => { utils.sponsor.listUsers.invalidate(); toast.success("Sponsor assigned"); },
    onError: (e: any) => toast.error(e.message),
  });
  const deleteUserMutation = trpc.sponsor.deleteUser.useMutation({
    onSuccess: () => { utils.sponsor.listUsers.invalidate(); toast.success("User deleted"); setDeleteConfirm(null); },
    onError: (e: any) => toast.error(e.message),
  });
  const preRegisterMutation = trpc.sponsor.preRegisterUser.useMutation({
    onSuccess: () => {
      utils.sponsor.listUsers.invalidate();
      toast.success("User added — they can now log in with their email and password.");
      setAddOpen(false); setAddName(""); setAddEmail(""); setAddRole("user"); setAddSponsorId("__none__"); setAddPassword("");
    },
    onError: (e: any) => toast.error(e.message),
  });
  const setAdminPasswordMutation = trpc.sponsorAuth.setAdminPassword.useMutation({
    onSuccess: () => { toast.success("Password set — this user can now log in."); setPasswordUserId(null); setPasswordValue(""); },
    onError: (e: any) => toast.error(e.message),
  });
  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addRole, setAddRole] = useState<"admin" | "staff" | "user">("user");
  const [addSponsorId, setAddSponsorId] = useState<string>("__none__");
  const [addPassword, setAddPassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [passwordUserId, setPasswordUserId] = useState<number | null>(null);
  const [passwordValue, setPasswordValue] = useState("");

  if (isLoading) return <div className="flex items-center justify-center h-32"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  const pendingUsers = (users ?? []).filter(u => u.openId.startsWith("pending:"));
  const realUsers = (users ?? []).filter(u => !u.openId.startsWith("pending:"));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Manage admin, staff, and sponsor user accounts.</p>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <UserPlus className="h-4 w-4 mr-2" /> Add User
        </Button>
      </div>

      <Card className="bg-card border-border">
        <CardContent className="p-0">
          {realUsers.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <Users className="h-10 w-10 mx-auto mb-3 opacity-20" />
              <p>No users yet.</p>
            </div>
          ) : realUsers.map(user => {
            const initials = (user.name ?? "U").split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2);
            return (
              <div key={user.id} className="flex items-center gap-4 px-5 py-4 border-b border-border/50 last:border-0 flex-wrap">
                <Avatar className="h-9 w-9 shrink-0">
                  <AvatarFallback className="text-xs bg-primary/20 text-primary">{initials}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">{user.name ?? "Unknown"}</p>
                  <p className="text-xs text-muted-foreground">{user.email ?? user.openId}</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <Select value={user.role} onValueChange={v => updateRoleMutation.mutate({ userId: user.id, role: v as any })}>
                    <SelectTrigger className="w-32 h-8 text-xs bg-card border-border"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="staff">Staff</SelectItem>
                      <SelectItem value="user">Sponsor</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select
                    value={user.sponsorCompanyId ? String(user.sponsorCompanyId) : "__none__"}
                    onValueChange={v => assignSponsorMutation.mutate({ userId: user.id, sponsorCompanyId: v === "__none__" ? null : parseInt(v) })}>
                    <SelectTrigger className="w-44 h-8 text-xs bg-card border-border"><SelectValue placeholder="No sponsor" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">No sponsor</SelectItem>
                      {(sponsors ?? []).map(s => <SelectItem key={s.id} value={String(s.id)}>{s.legalName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <button onClick={() => { setPasswordUserId(user.id); setPasswordValue(""); }}
                    title="Set login password"
                    className="p-1.5 rounded text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors">
                    <KeyRound className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => setDeleteConfirm(user.id)}
                    className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Login URL banner */}
      <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-muted/60 border border-border text-sm">
        <span className="text-muted-foreground shrink-0">Login URL:</span>
        <code className="flex-1 text-xs font-mono truncate">{window.location.origin}/sponsor-login</code>
        <button
          onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/sponsor-login`); toast.success("Copied!"); }}
          className="p-1.5 rounded hover:bg-background transition-colors text-muted-foreground hover:text-foreground shrink-0">
          <Copy className="h-3.5 w-3.5" />
        </button>
      </div>

      {pendingUsers.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Pending — no password set yet</p>
          <Card className="bg-card border-border">
            <CardContent className="p-0">
              {pendingUsers.map(user => (
                <div key={user.id} className="flex items-center gap-4 px-5 py-3 border-b border-border/50 last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{user.name ?? "Unknown"}</p>
                    <p className="text-xs text-muted-foreground">{user.email ?? user.openId.replace("pending:", "")}</p>
                  </div>
                  <Badge variant="outline" className="text-xs text-amber-600 border-amber-300 bg-amber-50">No password</Badge>
                  <button onClick={() => { setPasswordUserId(user.id); setPasswordValue(""); }}
                    title="Set login password"
                    className="p-1.5 rounded text-amber-600 hover:text-white hover:bg-amber-500 transition-colors">
                    <KeyRound className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => setDeleteConfirm(user.id)} className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add user dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add User</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input value={addName} onChange={e => setAddName(e.target.value)} placeholder="Jane Smith" />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={addEmail} onChange={e => setAddEmail(e.target.value)} placeholder="jane@company.com" />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={addRole} onValueChange={v => setAddRole(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="staff">Staff (View-Only)</SelectItem>
                  <SelectItem value="user">Sponsor Manager</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {addRole === "user" && (
              <div className="space-y-1.5">
                <Label>Sponsor Company (optional)</Label>
                <Select value={addSponsorId} onValueChange={setAddSponsorId}>
                  <SelectTrigger><SelectValue placeholder="No sponsor" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {(sponsors ?? []).map(s => <SelectItem key={s.id} value={String(s.id)}>{s.legalName}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Password</Label>
              <PasswordInput value={addPassword} onChange={setAddPassword} placeholder="Min 6 characters" />
              <p className="text-xs text-muted-foreground">Share this with the user so they can sign in at the login page.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => preRegisterMutation.mutate({
              name: addName, email: addEmail, role: addRole,
              sponsorCompanyId: addSponsorId !== "__none__" ? parseInt(addSponsorId) : null,
              password: addPassword.trim() || undefined,
            })} disabled={preRegisterMutation.isPending || !addName.trim() || !addEmail.trim() || addPassword.length < 6}>
              {preRegisterMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Add User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleteConfirm} onOpenChange={open => { if (!open) setDeleteConfirm(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete User</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground py-2">Permanently delete this user account. This cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteConfirm && deleteUserMutation.mutate({ userId: deleteConfirm })}
              disabled={deleteUserMutation.isPending}>
              {deleteUserMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Set Password dialog */}
      <Dialog open={!!passwordUserId} onOpenChange={open => { if (!open) { setPasswordUserId(null); setPasswordValue(""); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Set Login Password</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground py-1">Set a password so this admin/staff user can sign in at the login page.</p>
          <div className="space-y-1.5 py-2">
            <Label>New Password</Label>
            <PasswordInput value={passwordValue} onChange={setPasswordValue} placeholder="Min 6 characters" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setPasswordUserId(null); setPasswordValue(""); }}>Cancel</Button>
            <Button onClick={() => passwordUserId && setAdminPasswordMutation.mutate({ userId: passwordUserId, password: passwordValue })}
              disabled={setAdminPasswordMutation.isPending || passwordValue.length < 6}>
              {setAdminPasswordMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Set Password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminUsers() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">User Management</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage sponsor logins and admin/staff accounts.</p>
      </div>
      <Tabs defaultValue="sponsors">
        <TabsList className="mb-4">
          <TabsTrigger value="sponsors" className="flex items-center gap-2">
            <Building2 className="h-3.5 w-3.5" /> Sponsor Logins
          </TabsTrigger>
          <TabsTrigger value="admin" className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5" /> Admin / Staff
          </TabsTrigger>
        </TabsList>
        <TabsContent value="sponsors">
          <SponsorLoginsTab />
        </TabsContent>
        <TabsContent value="admin">
          <AdminStaffTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
