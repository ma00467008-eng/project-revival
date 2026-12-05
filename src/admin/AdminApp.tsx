
import React, { useState } from "react";
import "./admin.css";

const menu = [
  { name: "Dashboard", icon: "▦" },
  { name: "Users", icon: "♙" },
  { name: "Games", icon: "🎮" },
  { name: "Deposits", icon: "↓" },
  { name: "Withdrawals", icon: "↑" },
  { name: "Payment Methods", icon: "▣" },
  { name: "Promotions", icon: "◇" },
  { name: "Gift Codes", icon: "🎁" },
  { name: "Agents", icon: "♧" },
  { name: "Earnings", icon: "↗" },
  { name: "Settings", icon: "⚙" },
];

const stats = [
  ["Total Users", "0", "+ Registered accounts"],
  ["Total Deposits", "Rs 0", "All-time deposits"],
  ["Total Withdrawals", "Rs 0", "All-time withdrawals"],
  ["Pending Deposits", "0", "Awaiting review"],
  ["Pending Withdrawals", "0", "Awaiting review"],
  ["Platform Revenue", "Rs 0", "Requires backend calculation"],
];

export default function AdminApp() {
  const [active, setActive] = useState("Dashboard");
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <div className="admin-layout">
      <aside className={`admin-sidebar ${mobileMenu ? "show" : ""}`}>
        <div className="admin-brand">
          <div className="brand-icon">P</div>
          <div>
            <h2>PROJECT REVIVAL</h2>
            <span>ADMIN CONTROL PANEL</span>
          </div>
        </div>

        <div className="menu-label">MAIN MENU</div>

        <nav>
          {menu.map((item) => (
            <button
              key={item.name}
              className={`menu-item ${
                active === item.name ? "active" : ""
              }`}
              onClick={() => {
                setActive(item.name);
                setMobileMenu(false);
              }}
            >
              <span>{item.icon}</span>
              {item.name}
              {item.name === "Deposits" && (
                <small className="menu-tag">Review</small>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="admin-avatar">A</div>
          <div>
            <strong>Administrator</strong>
            <span>Platform Admin</span>
          </div>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <button
            className="mobile-toggle"
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            ☰
          </button>

          <div>
            <h1>{active}</h1>
            <p>Project Revival / {active}</p>
          </div>

          <div className="header-right">
            <span className="system-status">
              <i /> System dashboard
            </span>
            <button className="admin-profile">A</button>
          </div>
        </header>

        <div className="admin-content">
          {active === "Dashboard" && <Dashboard />}

          {active !== "Dashboard" && (
            <section className="placeholder-section">
              <div className="placeholder-icon">✦</div>
              <h2>{active} Management</h2>
              <p>
                This module is ready for implementation.
                Connect it to your verified backend data before
                enabling live management actions.
              </p>
              <span className="development-label">
                MODULE UNDER DEVELOPMENT
              </span>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function Dashboard() {
  return (
    <>
      <div className="welcome-section">
        <div>
          <h2>Welcome to Project Revival</h2>
          <p>Monitor and manage your platform from one place.</p>
        </div>
        <span className="date-label">ADMIN OVERVIEW</span>
      </div>

      <div className="stats-grid">
        {stats.map(([title, value, description], index) => (
          <div className="stat-card" key={title}>
            <div className="stat-top">
              <span>{title}</span>
              <div className={`stat-icon icon-${index}`}>
                {["♙", "↓", "↑", "◷", "◷", "↗"][index]}
              </div>
            </div>
            <h2>{value}</h2>
            <p>{description}</p>
          </div>
        ))}
      </div>

      <div className="dashboard-grid">
        <section className="panel-card">
          <div className="panel-heading">
            <div>
              <h3>Platform Activity</h3>
              <p>Connect analytics to display actual activity.</p>
            </div>
            <span className="development-label">NO DATA</span>
          </div>
          <div className="empty-chart">
            <div className="chart-placeholder">Analytics unavailable</div>
            <p>Waiting for backend integration</p>
          </div>
        </section>

        <section className="panel-card">
          <h3>Quick Management</h3>
          <p>Access important admin modules.</p>
          <div className="quick-actions">
            {["Users", "Games", "Deposits", "Withdrawals"].map(
              (item) => (
                <div className="quick-item" key={item}>
                  <span>{item}</span>
                  <span>›</span>
                </div>
              )
            )}
          </div>
        </section>
      </div>

      <section className="panel-card recent-activity">
        <h3>Recent Transactions</h3>
        <p>Real transaction history will appear here after integration.</p>
        <div className="empty-state">
          No verified transaction data available.
        </div>
      </section>
    </>
  );
}
