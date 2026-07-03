import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { signIn, signUp } from "@/lib/auth.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";

const searchSchema = z.object({
  mode: z.enum(["signin", "signup"]).default("signin").catch("signin"),
  next: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/auth")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Sign in — AutoLink" },
      { name: "description", content: "Sign in to AutoLink to start a DMV request or manage your jobs." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function isSafeNext(p: string | null | undefined): p is string {
  return !!p && p.startsWith("/") && !p.startsWith("//");
}

function AuthPage() {
  const { mode, next } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const signInFn = useServerFn(signIn);
  const signUpFn = useServerFn(signUp);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const target = isSafeNext(next) ? next : "/dashboard";

  async function handleEmail(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "signup") {
        await signUpFn({ data: { email, password, full_name: name } });
        toast.success("Account created — welcome to AutoLink.");
      } else {
        await signInFn({ data: { email, password } });
        toast.success("Welcome back.");
      }
      queryClient.clear();
      navigate({ to: target });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
      <Card className="w-full shadow-elegant">
        <CardHeader>
          <CardTitle className="font-display text-2xl">
            {mode === "signup" ? "Create your account" : "Welcome back"}
          </CardTitle>
          <CardDescription>
            {mode === "signup"
              ? "Start a DMV request in under 5 minutes."
              : "Sign in to your AutoLink account."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleEmail} className="space-y-4">
            {mode === "signup" && (
              <div className="space-y-2">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={255} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={72} />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {mode === "signup" ? "Create account" : "Sign in"}
            </Button>
          </form>
          <div className="text-center text-sm text-muted-foreground">
            {mode === "signup" ? (
              <>Already have an account?{" "}
                <Link to="/auth" search={{ mode: "signin", next }} className="font-medium text-primary underline-offset-4 hover:underline">Sign in</Link>
              </>
            ) : (
              <>New to AutoLink?{" "}
                <Link to="/auth" search={{ mode: "signup", next }} className="font-medium text-primary underline-offset-4 hover:underline">Create an account</Link>
              </>
            )}
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
            <div className="font-medium text-foreground">Demo accounts (password: AutoLinkDemo2026!)</div>
            <div className="mt-1">customer@autolink.demo · agent@autolink.demo · admin@autolink.demo</div>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
