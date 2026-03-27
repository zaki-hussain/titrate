import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import {
  Activity,
  Brain,
  Clock3,
  LayoutDashboard,
  PlusSquare,
  Settings,
} from "lucide-react";
import styles from "@/components/Layout/Layout.module.css";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/log", label: "Log", icon: PlusSquare },
  { to: "/history", label: "History", icon: Clock3 },
  { to: "/tests", label: "Tests", icon: Brain },
  { to: "/trends", label: "Trends", icon: Activity },
  { to: "/settings", label: "Settings", icon: Settings },
];

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className={styles.appFrame}>
      <header className={styles.header}>
        <h1 className={styles.headerTitle}>Titrate</h1>
      </header>

      <aside className={styles.sideNav} aria-label="Primary navigation">
        <nav className={styles.navList}>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `${styles.navItem} ${isActive ? styles.navItemActive : ""}`
                }
              >
                <Icon className={styles.navIcon} size={20} aria-hidden="true" />
                <span className={styles.navLabel}>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </aside>

      <main className={styles.main}>
        <div className={styles.mainInner}>{children}</div>
      </main>

      <nav className={styles.bottomNav} aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `${styles.bottomNavItem} ${
                  isActive ? styles.bottomNavItemActive : ""
                }`
              }
            >
              <Icon className={styles.navIcon} size={20} aria-hidden="true" />
              <span className={styles.bottomNavLabel}>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
