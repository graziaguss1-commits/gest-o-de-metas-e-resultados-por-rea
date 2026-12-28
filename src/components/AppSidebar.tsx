import { NavLink, useLocation } from "react-router-dom";
import { ClipboardList, CalendarCheck, Siren, Sun, HelpCircle, LayoutDashboard, LogOut, Plus, Settings, Target } from "lucide-react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

type NavItem = { title: string; url: string; icon: typeof LayoutDashboard; adminOnly?: boolean };

export function AppSidebar({ onLancarResultado }: { onLancarResultado?: () => void }) {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { pathname } = useLocation();
  const { signOut, profile, isAdmin } = useAuth();
  // Menu simples: Hoje, Urgentes fora da meta, Semana, Metas e Revisão.
  // As rotas antigas continuam acessíveis por link direto.
  const items: NavItem[] = [
    { title: "Hoje", url: "/", icon: Sun },
    { title: "Urgentes", url: "/acoes", icon: Siren },
    { title: "Semana", url: "/planejamento-semanal", icon: CalendarCheck },
    { title: "Metas 2027", url: "/metas", icon: Target },
    { title: "Revisão", url: "/resumo-semanal", icon: ClipboardList },
  ];
  const footerItems: NavItem[] = [
    { title: "Ajuda", url: "/ajuda", icon: HelpCircle },
    { title: "Configurações", url: "/configuracoes", icon: Settings },
  ];
  const initials = (profile?.full_name || "?").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
  const isActive = (url: string) => url === "/" ? pathname === "/" : pathname.startsWith(url);
  const menu = (entries: NavItem[]) => <SidebarMenu>{entries.filter((i) => !i.adminOnly || isAdmin).map((item) => {
    const active = isActive(item.url);
    return <SidebarMenuItem key={item.url}><SidebarMenuButton asChild isActive={active} tooltip={item.title} className={active ? "relative min-h-11 rounded-[12px] bg-white/15 text-white hover:bg-white/15 hover:text-white before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-r-full before:bg-[#FFC4A8]" : "min-h-11 rounded-[12px] text-[#F7ECE5]/80 hover:bg-white/10 hover:text-white"}><NavLink to={item.url} className="flex min-h-11 items-center gap-3"><item.icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />{!collapsed && <span className="text-sm font-semibold">{item.title}</span>}</NavLink></SidebarMenuButton></SidebarMenuItem>;
  })}</SidebarMenu>;

  return <Sidebar collapsible="icon" className="border-r-0 [font-family:Manrope,system-ui,sans-serif]">
    <SidebarContent className="px-2 pt-5">
      {!collapsed && <div className="px-3 mb-7 select-none"><div className="text-[22px] font-light leading-none text-white [font-family:Fraunces,Georgia,serif]">Painel de <span className="text-[#FFC4A8]">Performance</span></div><div className="mt-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#F7ECE5]/70 [font-family:'JetBrains_Mono',monospace]">Metas · execução · evolução</div></div>}
      {onLancarResultado && !collapsed && <div className="px-3 mb-3"><Button variant="ghost" className="min-h-11 w-full justify-start gap-2 rounded-[12px] bg-gradient-to-br from-[#FF9E7A] to-[#F26B3A] text-sm font-extrabold text-[#1C0F07] shadow-[0_10px_24px_rgba(28,15,7,0.25)] hover:brightness-105 hover:text-[#1C0F07]" onClick={onLancarResultado}><Plus className="h-4 w-4" strokeWidth={1.75} />Lançar resultado</Button></div>}
      <SidebarGroup><SidebarGroupContent>{menu(items)}</SidebarGroupContent></SidebarGroup>
    </SidebarContent>
    <SidebarFooter className="border-t border-white/15 pt-3 pb-3">
      {menu(footerItems)}
      {!collapsed ? <div className="mt-2 flex items-center gap-2 px-2"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF9E7A] to-[#F26B3A] text-xs font-extrabold text-[#1C0F07]">{initials || "•"}</div><div className="min-w-0 flex-1"><div className="truncate text-xs font-medium text-white">{profile?.full_name || "Usuário"}</div>{isAdmin && <div className="text-[9px] uppercase tracking-wider text-[#F7ECE5]/70">Admin</div>}</div><Button variant="ghost" size="icon" onClick={signOut} className="h-11 w-11 shrink-0 rounded-[12px] text-[#F7ECE5]/80 hover:bg-white/10 hover:text-white" title="Sair"><LogOut className="h-4 w-4" /></Button></div> : <Button variant="ghost" size="icon" onClick={signOut} className="mx-auto h-11 w-11 rounded-[12px] text-[#F7ECE5]/80 hover:bg-white/10 hover:text-white" title="Sair"><LogOut className="h-4 w-4" /></Button>}
    </SidebarFooter>
  </Sidebar>;
}
