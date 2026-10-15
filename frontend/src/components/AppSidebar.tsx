"use client"

import { Home, Wallet, Receipt, Settings, Sparkles, CheckSquare, Mail, LogOut, User as UserIcon } from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarFooter,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import Link from "next/link"
import { usePathname } from "next/navigation"

const itemGroups = [
  {
    label: "Finance",
    items: [
      { title: "Overview", url: "/dashboard", icon: Home },
      { title: "Accounts", url: "/dashboard/accounts", icon: Wallet },
      { title: "Transactions", url: "/dashboard/transactions", icon: Receipt },
    ]
  },
  {
    label: "Productivity",
    items: [
      { title: "Tasks", url: "/dashboard/tasks", icon: CheckSquare },
      { title: "Mailbox", url: "/dashboard/mail", icon: Mail },
    ]
  },
  {
    label: "Workspace",
    items: [
      { title: "AI Assistant", url: "/dashboard/assistant", icon: Sparkles },
      { title: "Settings", url: "/dashboard/settings", icon: Settings },
    ]
  }
]

export function AppSidebar({ user, onLogout }: { user?: { name?: string; full_name?: string; email?: string } | null, onLogout?: () => void }) {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex h-16 shrink-0 items-center justify-start flex-row border-b px-4">
        <SidebarTrigger />
      </SidebarHeader>
      <SidebarContent>
        {itemGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const isOverview = item.url === '/dashboard';
                  const active = isOverview 
                    ? pathname === item.url 
                    : (pathname === item.url || pathname.startsWith(item.url + "/"));
                    
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton render={<Link href={item.url} />} isActive={active}>
                        <item.icon />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      {user && (
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger render={<SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground" />}>
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarFallback className="rounded-lg">{user?.full_name?.charAt(0) || 'U'}</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{user?.full_name}</span>
                    <span className="truncate text-xs">{user?.email}</span>
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg" side="right" align="end" sideOffset={4}>
                  <DropdownMenuItem className="cursor-pointer">
                    <UserIcon className="mr-2 h-4 w-4" />
                    <span>Profile</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer text-destructive focus:text-destructive" onClick={onLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      )}
      <SidebarRail />
    </Sidebar>
  )
}
