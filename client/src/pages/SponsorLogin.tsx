import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Loader2, Lock, Mail } from "lucide-react";

export default function SponsorLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const utils = trpc.useUtils();

  const login = trpc.sponsorAuth.loginWithPassword.useMutation({
    onSuccess: async (data) => {
      await utils.auth.me.invalidate();
      // Redirect based on role — admin/staff go to admin panel, sponsors to dashboard
      if (data.role === "admin" || data.role === "staff") {
        window.location.href = "/";
      } else {
        window.location.href = "/";
      }
    },
    onError: (e) => toast.error(e.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    login.mutate({ email: email.trim(), password });
  };

  return (
    <div className="min-h-screen bg-[#faf9f7] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo / Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-stone-900 mb-4">
            <span className="text-white font-bold text-lg">VS</span>
          </div>
          <h1 className="text-2xl font-bold text-stone-900">VidSummit 2026</h1>
          <p className="text-stone-500 text-sm mt-1">Sponsor Management Hub</p>
        </div>

        {/* Login card */}
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-8">
          <h2 className="text-lg font-semibold text-stone-900 mb-1">Sign in to your account</h2>
          <p className="text-sm text-stone-500 mb-6">
            Use the credentials provided by the VidSummit team.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                <Input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="pl-9 h-10 border-stone-200 bg-stone-50 focus:bg-white"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
                <Input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-9 h-10 border-stone-200 bg-stone-50 focus:bg-white"
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-10 bg-stone-900 hover:bg-stone-800 text-white"
              disabled={login.isPending || !email.trim() || !password}
            >
              {login.isPending ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Signing in...</>
              ) : (
                "Sign In"
              )}
            </Button>
          </form>

          <p className="text-xs text-stone-400 text-center mt-6">
            Don't have credentials? Contact the VidSummit team.
          </p>
        </div>
      </div>
    </div>
  );
}
