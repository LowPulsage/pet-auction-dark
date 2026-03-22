import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skull, Loader2 } from "lucide-react";
import { useLocale } from "@/context/locale-context";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  const [, setLocation] = useLocation();
  const { refetch } = useAuth();
  const queryClient = useQueryClient();
  const { t } = useLocale();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || t.login.errorDefault);
        return;
      }

      queryClient.invalidateQueries({ queryKey: ["me"] });
      await refetch();
      setLocation("/");
    } catch (err) {
      setError(t.login.errorUnexpected);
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
      
      <div className="w-full max-w-md">
        <div className="bg-card/80 border border-border p-8 rounded-2xl gothic-border backdrop-blur-sm shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <Skull className="w-12 h-12 text-primary mb-4" />
            <h1 className="text-3xl font-display font-bold text-foreground">{t.login.title}</h1>
            <p className="text-muted-foreground font-mono text-sm mt-2 text-center">
              {t.login.subtitle}
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                {t.login.moniker}
              </label>
              <Input
                type="text"
                placeholder={t.login.usernamePlaceholder}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="font-mono bg-background/50 border-border/50 focus:border-primary"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                {t.login.secretWord}
              </label>
              <Input
                type="password"
                placeholder={t.login.passwordPlaceholder}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="font-mono bg-background/50 border-border/50 focus:border-primary"
                required
              />
            </div>

            {error && (
              <div className="p-3 bg-destructive/10 border border-destructive/30 rounded text-destructive text-sm font-mono">
                {error}
              </div>
            )}

            <Button 
              type="submit" 
              className="w-full font-display tracking-widest text-lg h-12"
              disabled={isLoading}
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : t.login.enterVoid}
            </Button>
          </form>

          <div className="mt-6 text-center border-t border-border/50 pt-6">
            <p className="text-muted-foreground font-mono text-sm">
              {t.login.notBound}{" "}
              <Link href="/register" className="text-primary hover:text-primary-foreground transition-colors hover:underline">
                {t.login.signContract}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
