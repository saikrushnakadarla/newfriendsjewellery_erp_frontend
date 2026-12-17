import React, { useState, useContext, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronDown,
  faChevronUp,
} from "@fortawesome/free-solid-svg-icons";
import { FaSignOutAlt } from "react-icons/fa";
import logo from "../Components/Pages/Images/newfriends_logo.jpg";
import "./Navbar.css";
import { AuthContext } from "../Components/Pages/Login/Context";
import Swal from "sweetalert2";
import usePermission, {
  clearPermissionCache,
} from "../Components/hooks/usePermissions";

const MENUS = {
  masters: {
    title: "MASTERS",
    items: [
      { label: "User Master", to: "/usertable", module: "user_master", also: ["/usermaster"] },
      { label: "Customer Master", to: "/customerstable", module: "customer_master", also: ["/customermaster"] },
      { label: "Supplier Master", to: "/suppliertable", module: "supplier_master", also: ["/suppliermaster"] },
      { label: "Category Master", to: "/itemmastertable", module: "category_master", also: ["/itemmaster"] },
      { label: "Sub Category Master", to: "/subcategorytable", module: "subcategory_master", also: ["/subcategory"] },
      { label: "Purity", to: "/purity", module: "purity" },
      { label: "Metal Type", to: "/metaltype", module: "metal_type" },
      { label: "Design Master", to: "/designmaster", module: "design_master" },
      { label: "Accounts", to: "/accountstable", module: "accounts", also: ["/accounts"] },
      { label: "Worker Master", to: "/workerstable", module: "worker_master", also: ["/workermaster"] },
      { label: "Festival Offers", to: "/festofferstable", module: "festival_offers", also: ["/festoffers"] },
      { label: "Rates", to: "/rates", module: "rates" },
      { label: "Company Info", to: "/company_info", module: "company_info" },

      // Admin only
      { label: "Settings", to: "/permission", adminOnly: true },
      { label: "Role Based Permissions", to: "/role-permissions", adminOnly: true },
    ],
  },

  transactions: {
    title: "TRANSACTIONS",
    items: [
      { label: "Sales", to: "/salestable", module: "sales", also: ["/sales"] },
      { label: "Sales Return", to: "/salesreturn", module: "sales_return" },
      { label: "Estimate", to: "/estimatetable", module: "estimate", also: ["/estimates"] },
      { label: "Stock", to: "/stockEntryTable", module: "stock" },
      { label: "Payments", to: "/paymentstable", module: "payments", also: ["/payments"] },
      { label: "Receipts", to: "/receiptstable", module: "receipts", also: ["/receipts"] },
      { label: "Purchase", to: "/purchasetable", module: "purchase", also: ["/purchase"] },
      { label: "Repairs", to: "/repairstable", module: "repairs", also: ["/repairs"] },
      { label: "Orders", to: "/orderstable", module: "orders", also: ["/orders"] },
      { label: "Ledger", to: "/ledger", module: "ledger" },
      { label: "Profit & Loss", to: "/profit-loss", module: "profit_loss" },
      { label: "Balance Sheet", to: "/balance-sheet", module: "balance_sheet" },
      { label: "Trial Balance", to: "/trial-balance", module: "trial_balance" },
      { label: "URD Purchase", to: "/urdpurchasetable", module: "urd_purchase", also: ["/urd_purchase"] },
      { label: "Manufacturing", to: "/manufacturingtable", module: "manufacture", also: ["/manufacturing"] },
      { label: "Temporary Loan", to: "/temporaryloantable", module: "temporary_loan", also: ["/temporaryloan"] }
    ],
  },

  reports: {
    title: "REPORTS",
    items: [
      { label: "Stock Report", to: "/stockReport", module: "stock_report" },
      { label: "Sales Report", to: "/salesReport", module: "sales_report" },
      { label: "Sales Balance Report", to: "/salesBalanceReport", module: "sales_balance_report" },
      { label: "Estimate Report", to: "/estimateReport", module: "estimate_report" },
      { label: "Purchase Report", to: "/purchaseReport", module: "purchase_report" },
      { label: "Purchase Balance Report", to: "/purchaseBalanceReport", module: "purchase_balance_report" },
      { label: "Repairs Report", to: "/repairsReport", module: "repairs_report" },
      { label: "URDPurchase Report", to: "/urdPurchaseReport", module: "urd_purchase_report" },
      { label: "Rates Report", to: "/ratesdata", module: "rates_report" },
      { label: "Item Sale Report", to: "/itemsales", module: "item_sales_report" },
      { label: "Category By Weight", to: "/weightcategory", module: "weight_category_report" },

      // Branch Wise Sales - Uses existing Sales Report permission
      {
        label: "Branch Sales",
        module: "sales_report",
        children: [
          { label: "Branch 1", to: "/branch1-sales" },
          { label: "Branch 2", to: "/branch2-sales" },
          { label: "Branch 3", to: "/branch3-sales" },
        ],
      },

      // Branch Wise Purchase - Uses existing Purchase Report permission
      {
        label: "Branch Purchase",
        module: "purchase_report",
        children: [
          { label: "Branch 1", to: "/branch1-purchase" },
          { label: "Branch 2", to: "/branch2-purchase" },
          { label: "Branch 3", to: "/branch3-purchase" },
        ],
      },
    ],
  },
};

const HEADINGS = {
  "/sales": "SALES",
  "/salestable": "SALES",
  "/purchase": "PURCHASE",
  "/purchasetable": "PURCHASE",
  "/manufacturing": "MANUFACTURING",
  "/manufacturingtable": "MANUFACTURING",
  "/subcategory": "SUB CATEGORY",
  "/subcategorytable": "SUB CATEGORY",
  "/festoffers": "FESTIVAL OFFERS",
  "/festofferstable": "FESTIVAL OFFERS",
  "/salesreturn": "SALES RETURN",
  "/estimates": "ESTIMATE",
  "/estimatetable": "ESTIMATE",
  "/payments": "PAYMENTS",
  "/paymentstable": "PAYMENTS",
  "/receipts": "RECEIPTS",
  "/receiptstable": "RECEIPTS",
  "/repairs": "REPAIRS",
  "/repairstable": "REPAIRS",
  "/urd_purchase": "URD PURCHASE",
  "/urdpurchasetable": "URD PURCHASE",
  "/orders": "ORDERS",
  "/orderstable": "ORDERS",
  "/customermaster": "CUSTOMERS",
  "/customerstable": "CUSTOMERS",
  "/suppliermaster": "SUPPLIERS",
  "/suppliertable": "SUPPLIERS",
  "/itemmaster": "CATEGORY",
  "/itemmastertable": "CATEGORY",
  "/purity": "PURITY",
  "/metaltype": "METAL TYPE",
  "/designmaster": "DESIGN MASTER",
  "/accounts": "ACCOUNTS",
  "/accountstable": "ACCOUNTS",
  "/workermaster": "WORKERS",
  "/workerstable": "WORKERS",
  "/rates": "RATES",
  "/company_info": "COMPANY INFO",
  "/permission": "PERMISSION",
  "/role-permissions": "ROLE PERMISSIONS",
  "/stockEntryTable": "STOCK",
  "/usertable": "USER",
  "/usermaster": "USER",
  "/temporaryloan": "TEMPORARY LOAN",
"/temporaryloantable": "TEMPORARY LOAN",
};

function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);

  // Controls nested submenu
  const [openSub, setOpenSub] = useState(null);

  const { userName } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();

  const { can, isAdmin, loading } = usePermission(); 

  const generateUUID = () => {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

  // Clear page-specific localStorage when leaving /purchase and /orders
  useEffect(() => {
    if (location.pathname !== "/purchase") {
      localStorage.removeItem("tableData");
    }

    if (!["/orders", "/manufacturing"].includes(location.pathname)) {
      localStorage.removeItem("orderDetails");
      localStorage.removeItem("paymentDetails");
      localStorage.removeItem("oldTableData");
      localStorage.removeItem("schemeTableData");
      localStorage.removeItem("discount");
    }
  }, [location.pathname]);

  // Per-tab id (URL -> sessionStorage -> new UUID)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    let tabId = params.get("tabId") || sessionStorage.getItem("tabId");

    if (!tabId) {
      tabId = generateUUID();

      sessionStorage.setItem("tabId", tabId);

      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}?tabId=${tabId}`
      );
    }
  }, []);

  const closeAll = () => {
    setOpenMenu(null);
    setOpenSub(null);
    setIsOpen(false);
  };

  const handleLogout = () => {
    Swal.fire({
      title: "Are you sure?",
      text: "Do you really want to log out?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, log out!",
      cancelButtonText: "Cancel",
    }).then((result) => {
      if (result.isConfirmed) {
        localStorage.removeItem("userRole");
        clearPermissionCache();
        navigate("/");
      }
    });
  };

  const isItemActive = (item) =>
    [item.to, ...(item.also || [])].includes(location.pathname)
      ? "active"
      : "";

  const isVisible = (item) => {
    if (item.adminOnly) return isAdmin;
    if (loading) return false;

    return can(item.module, "view");
  };

  const renderMenu = (key) => {
    const menu = MENUS[key];

    // Admin-only visibility logic
    const itemsWithState = menu.items
      .filter((item) => !item.adminOnly || isAdmin)
      .map((item) => ({
        item,
        visible: isVisible(item),
      }));

    const anyVisible = itemsWithState.some((x) => x.visible);

    if (!anyVisible) return null;

    const open = openMenu === key;

    return (
      <div
        key={key}
        className="navbar-dropdown"
        onMouseEnter={() => setOpenMenu(key)}
        onMouseLeave={() => {
          setOpenMenu(null);
          setOpenSub(null);
        }}
      >
        <span className="navbar-dropdown-title">
          {menu.title}{" "}
          <FontAwesomeIcon
            icon={open ? faChevronUp : faChevronDown}
            className="dropdown-arrow-icon"
          />
        </span>

        {open && (
          <div className="navbar-dropdown-content">
            {itemsWithState.map(({ item, visible }) => {
              // Nested submenu support
              if (item.children) {
                return visible ? (
                  <div
                    key={item.label}
                    style={{
                      position: "relative",
                    }}
                    onMouseEnter={() => setOpenSub(item.label)}
                    onMouseLeave={() => setOpenSub(null)}
                  >
                    <span
                      style={{
                        padding: "8px 15px",
                        display: "block",
                        cursor: "pointer",
                        fontSize: "14px",
                      }}
                    >
                      {item.label} ▸
                    </span>

                    {openSub === item.label && (
                      <div
                        style={{
                          position: "absolute",
                          left: "100%",
                          top: 0,
                          background: "#fff",
                          minWidth: 150,
                          boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
                          zIndex: 1000,
                        }}
                      >
                        {item.children.map((c) => (
                          <Link
                            key={c.to}
                            to={c.to}
                            onClick={closeAll}
                            className={isItemActive(c)}
                            style={{
                              display: "block",
                              padding: "8px 15px",
                              color: "#333",
                              textDecoration: "none",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {c.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null;
              }

              // Normal menu items and permission handling
              return visible ? (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={closeAll}
                  className={isItemActive(item)}
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  key={item.to || item.label}
                  className="navbar-item-disabled"
                  title="You don't have Read permission for this module"
                  style={{
                    padding: "8px 15px",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    color: "#a0a0a0",
                    cursor: "not-allowed",
                    pointerEvents: "none",
                    fontSize: "14px",
                  }}
                >
                  {item.label}
                  <i className="bi bi-lock-fill" style={{ fontSize: 10 }}></i>
                </span>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <header className="navbar-header">
      <div className="navbar-brand">
        <img src={logo} alt="Logo" style={{ width: "110px", height: "60px" }} />
      </div>

      <div
        className={`navbar-hamburger ${isOpen ? "open" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="navbar-bar"></div>
        <div className="navbar-bar"></div>
        <div className="navbar-bar"></div>
      </div>

      <nav className={`navbar-links ${isOpen ? "open" : ""}`}>
        <div>
          <span>
            <Link
              to="/dashboard"
              onClick={closeAll}
              style={{
                color: location.pathname === "/dashboard" ? "#a36e29" : "black",
                backgroundColor: "transparent",
                textDecoration: "none",
              }}
            >
              DASHBOARD
            </Link>
          </span>
        </div>

        {Object.keys(MENUS).map(renderMenu)}

        <div>
          <span>
            {HEADINGS[location.pathname] && (
              <h1 className="path-heading">{HEADINGS[location.pathname]}</h1>
            )}
          </span>
        </div>
      </nav>

      <div className="username">{userName}</div>

      <div className="navbar-logout">
        <button className="logout-button" onClick={handleLogout}>
          <FaSignOutAlt size={18} /> Logout
        </button>
      </div>
    </header>
  );
}

export default Navbar;