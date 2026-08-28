"use client"

import { Home, Wallet, Settings, Landmark, Sparkles, CheckSquare, Mail } from "lucide-react"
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
} from "@/components/ui/sidebar"
import Link from "next/link"
import { usePathname } from "next/navigation"

const itemGroups = [
  {
    label: "Finance",
    items: [
      { title: "Overview", url: "/dashboard", icon: Home },
      { title: "Accounts", url: "/dashboard/accounts", icon: Wallet },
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

export function AppSidebar() {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex h-16 shrink-0 items-center justify-center border-b px-6">
        <div className="flex items-center gap-2">
          <Wallet className="w-6 h-6 text-primary" />
          <span className="font-bold text-xl text-primary">Monevo</span>
        </div>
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
      <SidebarRail />
    </Sidebar>
  )
}
