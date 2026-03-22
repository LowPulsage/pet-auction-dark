import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import Auctions from "@/pages/auctions";
import PetDetail from "@/pages/pet-detail";
import Login from "@/pages/login";
import Register from "@/pages/register";
import Admin from "@/pages/admin";
import Profile from "@/pages/profile";
import MyPets from "@/pages/my-pets";
import Achievements from "@/pages/achievements";
import Arena from "@/pages/arena";
import BossRoad from "@/pages/bosses";
import Shop from "@/pages/shop";
import Dashboard from "@/pages/dashboard";
import { useAuctionSocket } from "@/hooks/use-auction-socket";
import { NavBar } from "@/components/nav-bar";
import { Footer } from "@/components/footer";
import { ReviveProvider } from "@/context/revive-context";
import { LocaleProvider } from "@/context/locale-context";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false, // Prevent refetching since socket handles updates
      staleTime: 60 * 1000,
    },
  },
});

// A wrapper to hook into the socket at the app level
function SocketManager({ children }: { children: React.ReactNode }) {
  useAuctionSocket();
  return <>{children}</>;
}

function Router() {
  return (
    <div className="flex flex-col min-h-screen">
      <NavBar />
      <main className="flex-1">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/auctions" component={Auctions} />
          <Route path="/profile" component={Profile} />
          <Route path="/my-pets" component={MyPets} />
          <Route path="/achievements" component={Achievements} />
          <Route path="/arena/bosses" component={BossRoad} />
          <Route path="/arena" component={Arena} />
          <Route path="/shop" component={Shop} />
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/login" component={Login} />
          <Route path="/register" component={Register} />
          <Route path="/admin" component={Admin} />
          <Route path="/pets/:id" component={PetDetail} />
          <Route component={NotFound} />
        </Switch>
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <LocaleProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <ReviveProvider>
              <SocketManager>
                <Router />
              </SocketManager>
            </ReviveProvider>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </LocaleProvider>
  );
}

export default App;
