import { NavLink, Outlet } from 'react-router'
import { NAV_ITEMS, NAV_SETTINGS, type NavItem } from './navigation.ts'

// Grundlayout: Seitenleiste ab Tablet-Breite, auf dem Smartphone eine Leiste am unteren Rand
// Daneben bzw. darüber die aktuelle Seite (<Outlet />). Gesucht wird in den Bereichen selbst.

function SidebarLink({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.path}
      end={item.path === '/'}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
          isActive ? 'bg-sidebar-accent text-foreground' : 'text-muted-foreground hover:text-foreground'
        }`
      }
    >
      <Icon size={16} className={item.colorClass} aria-hidden />
      {item.label}
    </NavLink>
  )
}

function BottomLink({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.path}
      end={item.path === '/'}
      className={({ isActive }) =>
        `flex flex-col items-center gap-1 py-2 text-[11px] ${isActive ? 'text-foreground' : 'text-muted-foreground'}`
      }
    >
      <Icon size={20} className={item.colorClass} aria-hidden />
      {item.label}
    </NavLink>
  )
}

export function AppLayout() {
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-52 shrink-0 flex-col border-r border-border bg-sidebar px-3 py-6 md:flex">
        <span className="mb-8 px-3 text-xl font-bold text-primary">MedVent</span>
        <nav aria-label="Hauptnavigation" className="flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <SidebarLink key={item.path} item={item} />
          ))}
          <div className="mt-auto border-t border-border pt-3">
            <SidebarLink item={NAV_SETTINGS} />
          </div>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Auf dem Smartphone fehlt die Seitenleiste – der Name steht dann oben */}
        <header className="sticky top-0 z-10 border-b border-border bg-background/90 px-4 py-3 backdrop-blur md:hidden">
          <span className="font-bold text-primary">MedVent</span>
        </header>
        <main className="flex-1 px-4 pt-6 pb-24 md:px-8 md:pt-8 md:pb-8">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Hauptnavigation mobil"
        className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-border bg-sidebar md:hidden"
      >
        {[...NAV_ITEMS, NAV_SETTINGS].map((item) => (
          <BottomLink key={item.path} item={item} />
        ))}
      </nav>
    </div>
  )
}
