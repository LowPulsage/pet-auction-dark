import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skull, Loader2 } from "lucide-react";
import { useLocale } from "@/context/locale-context";

export default function Register() {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  const [, setLocation] = useLocation();
  const { refetch } = useAuth();
  const queryClient = useQueryClient();
  const { t } = useLocale();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError(t.register.errorPasswordMismatch);
      return;
    }

    if (username.length < 3) {
      setError(t.register.errorUsernameTooShort);
      return;
    }

    if (password.length < 6) {
      setError(t.register.errorPasswordTooShort);
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || t.register.errorDefault);
        return;
      }

      queryClient.invalidateQueries({ queryKey: ["me"] });
      await refetch();
      setLocation("/");
    } catch (err) {
      setError(t.register.errorUnexpected);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="py-20 flex items-center justify-center p-4 relative pt-16">
      <div 
        className="fixed inset-0 z-[-1] opacity-10 pointer-events-none bg-cover bg-center"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/bg-texture.webp)` }}
      />
      
      <div className="w-full max-w-md my-8">
        <div className="bg-card/80 border border-border p-8 rounded-2xl gothic-border backdrop-blur-sm shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <Skull className="w-12 h-12 text-primary mb-4" />
            <h1 className="text-3xl font-display font-bold text-foreground">{t.register.title}</h1>
            <p className="text-muted-foreground font-mono text-sm mt-2 text-center">
              {t.register.subtitle}
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                {t.register.trueName}
              </label>
              <Input
                type="text"
                placeholder={t.register.fullNamePlaceholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="font-mono bg-background/50 border-border/50 focus:border-primary"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                {t.register.moniker}
              </label>
              <Input
                type="text"
                placeholder={t.register.usernamePlaceholder}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="font-mono bg-background/50 border-border/50 focus:border-primary"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                {t.register.secretWord}
              </label>
              <Input
                type="password"
                placeholder={t.register.passwordPlaceholder}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="font-mono bg-background/50 border-border/50 focus:border-primary"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                {t.register.confirmSecretWord}
              </label>
              <Input
                type="password"
                placeholder={t.register.confirmPasswordPlaceholder}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="font-mono bg-background/50 border-border/50 focus:border-primary"
                required
              />
            </div>

            {error && (
              <div className="p-3 mt-2 bg-destructive/10 border border-destructive/30 rounded text-destructive text-sm font-mono">
                {error}
              </div>
            )}

            <Button 
              type="submit" 
              className="w-full font-display tracking-widest text-lg h-12 mt-6"
              disabled={isLoading}
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : t.register.sealContract}
            </Button>
          </form>

          <div className="mt-6 text-center border-t border-border/50 pt-6">
            <p className="text-muted-foreground font-mono text-sm">
              {t.register.alreadyBound}{" "}
              <Link href="/login" className="text-primary hover:text-primary-foreground transition-colors hover:underline">
                {t.register.acknowledge}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
