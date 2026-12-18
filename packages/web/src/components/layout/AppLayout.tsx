import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Activity,
  Brain,
  Clock3,
  LayoutDashboard,
  Plus,
  Settings,
} from "lucide-react";
import styles from "./AppLayout.module.css";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  /** Hidden from the bottom bar on phones, where space is tight. */
  primary: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Today", icon: LayoutDashboard, primary: true },
  { to: "/log", label: "Log", icon: Plus, primary: true },
  { to: "/tests", label: "Tests", icon: Brain, primary: true },
  { to: "/trends", label: "Trends", icon: Activity, primary: true },
  { to: "/history", label: "History", icon: Clock3, primary: true },
  { to: "/settings", label: "Settings", icon: Settings, primary: false },
];

const PRIMARY_NAV_ITEMS = NAV_ITEMS.filter((item) => item.primary);
const BOTTOM_NAV_ITEMS = PRIMARY_NAV_ITEMS;

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { pathname } = useLocation();
  // A running test owns the whole screen: chrome would invite a mis-tap and
  // navigating away mid-trial loses the session.
  const isImmersive = /^\/tests\/[^/]+$/.test(pathname);
  const currentTitle =
    NAV_ITEMS.find((item) =>
      item.to === "/" ? pathname === "/" : pathname.startsWith(item.to),
    )?.label ?? "Titrate";

  if (isImmersive) {
    return <div className={styles.immersive}>{children}</div>;
  }

  return (
    <div className={styles.frame}>
      <aside className={styles.sidebar} aria-label="Main">
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true" />
          <span className={styles.brandName}>Titrate</span>
        </div>
        <nav className={styles.sidebarNav}>
          {PRIMARY_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `${styles.sidebarLink} ${isActive ? styles.sidebarLinkActive : ""}`
              }
            >
              <item.icon size={18} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <nav className={styles.sidebarFooter}>
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `${styles.sidebarLink} ${isActive ? styles.sidebarLinkActive : ""}`
            }
          >
            <Settings size={18} aria-hidden="true" />
            <span>Settings</span>
          </NavLink>
        </nav>
      </aside>

      <header className={styles.mobileHeader}>
        <h1 className={styles.mobileTitle}>{currentTitle}</h1>
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `${styles.headerAction} ${isActive ? styles.headerActionActive : ""}`
          }
          aria-label="Settings"
        >
          <Settings size={20} aria-hidden="true" />
        </NavLink>
      </header>

      <main className={styles.main}>
        <div className={styles.content}>{children}</div>
      </main>

      <nav className={styles.bottomNav} aria-label="Main">
        {BOTTOM_NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              `${styles.bottomLink} ${isActive ? styles.bottomLinkActive : ""}`
            }
          >
            <item.icon size={20} aria-hidden="true" />
            <span className={styles.bottomLabel}>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
