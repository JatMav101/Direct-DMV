import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyRoles } from "@/lib/agencies.functions";
import { getSession, signOut } from "@/lib/auth.functions";

export function SiteHeader() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const sessionFn = useServerFn(getSession);
  const signOutFn = useServerFn(signOut);
  const { data: session, isLoading } = useQuery({
    queryKey: ["session"],
    queryFn: () => sessionFn(),
    staleTime: 60_000,
  });
  const userEmail = session?.user.email ?? null;

  const rolesFn = useServerFn(getMyRoles);
  const { data: rolesData } = useQuery({
    queryKey: ["my-roles", userEmail],
    queryFn: () => rolesFn(),
    enabled: !!userEmail,
    staleTime: 60_000,
  });

  const isAdmin = rolesData?.roles.includes("platform_admin");
  const hasAgency = (rolesData?.agencies?.length ?? 0) > 0;

  async function handleSignOut() {
    await queryClient.cancelQueries();
    await signOutFn();
    queryClient.clear();
    navigate({ to: "/", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2 font-display text-xl font-bold text-primary">
            <span className="inline-block h-7 w-7 rounded-md bg-primary" aria-hidden />
            AutoLink
          </Link>
          <nav className="hidden items-center gap-6 text-sm md:flex">
            <Link to="/how-it-works" className="text-muted-foreground transition-colors hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
              How it works
            </Link>
            <Link to="/for-agents" className="text-muted-foreground transition-colors hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
              For agents
            </Link>
            <Link to="/for-business" className="text-muted-foreground transition-colors hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>
              For business
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-3">
          {isLoading ? null : userEmail ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/dashboard">Dashboard</Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">Account</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="truncate">{userEmail}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild><Link to="/dashboard">My jobs</Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link to="/jobs/new">Start new request</Link></DropdownMenuItem>
                  {hasAgency ? (
                    <DropdownMenuItem asChild><Link to="/agent">Agent workspace</Link></DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem asChild><Link to="/agent/onboard">Apply as an agent</Link></DropdownMenuItem>
                  )}
                  {isAdmin && (
                    <DropdownMenuItem asChild><Link to="/admin">Admin</Link></DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={handleSignOut}>Sign out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/auth" search={{ mode: "signin", next: pathname }}>Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/auth" search={{ mode: "signup", next: pathname }}>Get started</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
