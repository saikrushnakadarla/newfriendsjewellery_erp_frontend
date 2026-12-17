import React, { useState, useEffect } from "react";
import "./RolePermission.css";
import baseURL from "../../Url/NodeBaseURL";
import { clearPermissionCache } from "../hooks/usePermissions";

// Shown until the user types load from the usertype table
const DEFAULT_ROLES = [
  { value: "super admin", label: "Super Admin" },
  { value: "admin", label: "Admin" },
  { value: "operator", label: "Operator" },
];

// "super admin" -> "Super Admin" (display only, the stored value stays lowercase)
const toLabel = (v) => String(v || "").replace(/\b\w/g, (c) => c.toUpperCase());

const ACTIONS = ["create", "read", "update", "delete"];

// Define which actions are allowed per module.
// If a module is not listed, it defaults to all actions.
const MODULE_RESTRICTIONS = {
  rates: ["read"],
  company_info: ["update", "delete"],
  ledger: ["read"],
  profit_loss: ["read"],
  balance_sheet: ["read"],
  trial_balance: ["read"],
  stock_report: ["read"],
  sales_report: ["read"],
  sales_balance_report: ["read"],
  estimate_report: ["read"],
  purchase_report: ["read"],
  purchase_balance_report: ["read"],
  repairs_report: ["read"],
  urd_purchase_report: ["read"],
  rates_report: ["read"],
  item_sales_report: ["read"],
  weight_category_report: ["read"],
};

const MODULE_GROUPS = [
  {
    title: "Masters",
    modules: [
      { id: "user_master", name: "User Master" },
      { id: "customer_master", name: "Customer Master" },
      { id: "supplier_master", name: "Supplier Master" },
      { id: "category_master", name: "Category Master" },
      { id: "subcategory_master", name: "Sub Category Master" },
      { id: "purity", name: "Purity" },
      { id: "metal_type", name: "Metal Type" },
      { id: "design_master", name: "Design Master" },
      { id: "accounts", name: "Accounts" },
      { id: "worker_master", name: "Worker Master" },
      { id: "festival_offers", name: "Festival Offers" },
      { id: "rates", name: "Rates" },
      { id: "company_info", name: "Company Info" },
    ],
  },
  {
    title: "Transactions",
    modules: [
      { id: "sales", name: "Sales" },
      { id: "sales_return", name: "Sales Return" },
      { id: "estimate", name: "Estimate" },
      { id: "stock", name: "Stock" },
      { id: "payments", name: "Payments" },
      { id: "receipts", name: "Receipts" },
      { id: "purchase", name: "Purchase" },
      { id: "repairs", name: "Repairs" },
      { id: "orders", name: "Orders" },
      { id: "urd_purchase", name: "URD Purchase" },
      { id: "manufacture", name: "Manufacture" }, 
      { id: "temporary_loan", name: "Temporary Loan" },
      { id: "ledger", name: "Ledger" },
      { id: "profit_loss", name: "Profit & Loss" },
      { id: "balance_sheet", name: "Balance Sheet" },
      { id: "trial_balance", name: "Trial Balance" },
    ],
  },
  {
    title: "Reports",
    modules: [
      { id: "stock_report", name: "Stock Report" },
      { id: "sales_report", name: "Sales Report" },
      { id: "sales_balance_report", name: "Sales Balance Report" },
      { id: "estimate_report", name: "Estimate Report" },
      { id: "purchase_report", name: "Purchase Report" },
      { id: "purchase_balance_report", name: "Purchase Balance Report" },
      { id: "repairs_report", name: "Repairs Report" },
      { id: "urd_purchase_report", name: "URD Purchase Report" },
      { id: "rates_report", name: "Rates Report" },
      { id: "item_sales_report", name: "Item Sale Report" },
      { id: "weight_category_report", name: "Category By Weight" },
    ],
  },
];

// Permissions for each role are filled in when that role is loaded,
// so user types added later work without any change here.
const createEmptyPermissions = () => ({});

function RolePermissions() {
  const [roles, setRoles] = useState(DEFAULT_ROLES);
  const [selectedRole, setSelectedRole] = useState("admin");
  const [permissions, setPermissions] = useState(createEmptyPermissions);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Load the user types from the usertype table
  useEffect(() => {
    fetch(`${baseURL}/user-types`)
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          setRoles(
            rows.map((r) => ({ value: r.user_type, label: toLabel(r.user_type) }))
          );
        }
      })
      .catch((err) => console.error("Could not load user types:", err));
  }, []);

  useEffect(() => {
    let active = true;

    const fetchRole = async () => {
      setLoading(true);
      setMessage("");
      setErrorMsg("");

      const url = `${baseURL}/api/role-permissions/${encodeURIComponent(
        selectedRole
      )}`;

      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Server returned ${res.status}`);
        const data = await res.json();
        if (!active) return;

        setPermissions((prev) => {
          const updated = { ...prev };
          const roleData = { ...prev[selectedRole] };

          MODULE_GROUPS.forEach((group) => {
            group.modules.forEach((module) => {
              const p = data?.permissions?.[module.id];
              roleData[module.id] = {
                create: !!p?.create,
                read: !!p?.read,
                update: !!p?.update,
                delete: !!p?.delete,
              };
            });
          });

          updated[selectedRole] = roleData;
          return updated;
        });
      } catch (err) {
        console.error("[RolePermissions] load error:", err);
        if (active) {
          setErrorMsg(`Could not load permissions. (${err.message})`);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchRole();

    return () => {
      active = false;
    };
  }, [selectedRole]);

  const currentPermissions = permissions[selectedRole] || {};

  const getRoleLabel = () =>
    roles.find((r) => r.value === selectedRole)?.label || selectedRole;

  const handlePermissionChange = (moduleId, action, checked) => {
    setPermissions((prev) => ({
      ...prev,
      [selectedRole]: {
        ...prev[selectedRole],
        [moduleId]: {
          ...prev[selectedRole]?.[moduleId],
          [action]: checked,
        },
      },
    }));
    setMessage("");
  };

  // Helper to determine if an action is allowed for a specific module
  const isActionAllowed = (moduleId, action) => {
    const allowed = MODULE_RESTRICTIONS[moduleId];
    if (!allowed) return true; // No restrictions = all allowed
    return allowed.includes(action);
  };

  const handleGroupChange = (group, checked) => {
    setPermissions((prev) => {
      const updatedRole = { ...prev[selectedRole] };
      group.modules.forEach((module) => {
        updatedRole[module.id] = {
          create: checked && isActionAllowed(module.id, "create"),
          read: checked && isActionAllowed(module.id, "read"),
          update: checked && isActionAllowed(module.id, "update"),
          delete: checked && isActionAllowed(module.id, "delete"),
        };
      });
      return { ...prev, [selectedRole]: updatedRole };
    });
    setMessage("");
  };

  const handleSelectAll = (checked) => {
    setPermissions((prev) => {
      const updatedRole = { ...prev[selectedRole] };
      MODULE_GROUPS.forEach((group) => {
        group.modules.forEach((module) => {
          updatedRole[module.id] = {
            create: checked && isActionAllowed(module.id, "create"),
            read: checked && isActionAllowed(module.id, "read"),
            update: checked && isActionAllowed(module.id, "update"),
            delete: checked && isActionAllowed(module.id, "delete"),
          };
        });
      });
      return { ...prev, [selectedRole]: updatedRole };
    });
    setMessage("");
  };

  const isGroupFullySelected = (group) =>
    group.modules.every((module) =>
      ACTIONS.every(
        (action) =>
          !isActionAllowed(module.id, action) ||
          currentPermissions[module.id]?.[action]
      )
    );

  const isAllSelected = MODULE_GROUPS.every((group) =>
    isGroupFullySelected(group)
  );

  const getGroupSelectedCount = (group) =>
    group.modules.reduce((total, module) => {
      return (
        total +
        ACTIONS.filter(
          (action) =>
            isActionAllowed(module.id, action) &&
            currentPermissions[module.id]?.[action]
        ).length
      );
    }, 0);

  const getGroupTotalCount = (group) =>
    group.modules.reduce((total, module) => {
      return (
        total + ACTIONS.filter((action) => isActionAllowed(module.id, action)).length
      );
    }, 0);

  const handleSave = async () => {
    setSaving(true);
    setMessage("");
    setErrorMsg("");

    const url = `${baseURL}/api/role-permissions/${encodeURIComponent(
      selectedRole
    )}`;

    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions: currentPermissions }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || `Server returned ${res.status}`);
      }

      clearPermissionCache();

      setMessage(`${getRoleLabel()} permissions saved successfully.`);
    } catch (err) {
      console.error("[RolePermissions] save error:", err);
      setErrorMsg(`Save failed: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm(`Reset all permissions for ${getRoleLabel()}?`)) return;

    setErrorMsg("");
    const url = `${baseURL}/api/role-permissions/${encodeURIComponent(selectedRole)}`;

    try {
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok) throw new Error(`Server returned ${res.status}`);

      setPermissions((prev) => {
        const updatedRole = { ...prev[selectedRole] };
        MODULE_GROUPS.forEach((group) => {
          group.modules.forEach((module) => {
            updatedRole[module.id] = {
              create: false,
              read: false,
              update: false,
              delete: false,
            };
          });
        });
        return { ...prev, [selectedRole]: updatedRole };
      });

      clearPermissionCache();
      setMessage("Permissions have been reset.");
    } catch (err) {
      console.error("[RolePermissions] reset error:", err);
      setErrorMsg(`Reset failed: ${err.message}`);
    }
  };

  return (
    <div className="role-permissions__page">
      <div className="role-permissions__header">
        <div>
          <h2>Role Permissions</h2>
          <p>Manage module access and CRUD permissions for each user type.</p>
        </div>
        <div className="role-permissions__header-icon">
          <i className="bi bi-shield-lock"></i>
        </div>
      </div>

      <div className="role-permissions__card">
        <div className="role-permissions__toolbar">
          <div className="role-permissions__role-selector">
            <label htmlFor="rp-user-role">
              User Type
              <span
                style={{
                  marginLeft: 10,
                  color: "#a36e29",
                  fontWeight: 700,
                  fontSize: 12,
                  textTransform: "uppercase",
                }}
              >
                Editing: {selectedRole}
              </span>
            </label>
            <select
              id="rp-user-role"
              value={selectedRole}
              onChange={(e) => {
                setSelectedRole(e.target.value);
                setMessage("");
                setErrorMsg("");
              }}
              disabled={loading || saving}
            >
              {roles.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
          </div>

          <label className="role-permissions__select-all">
            <input
              type="checkbox"
              checked={isAllSelected}
              onChange={(e) => handleSelectAll(e.target.checked)}
              disabled={loading || saving}
            />
            <span>Select All Permissions</span>
          </label>
        </div>

        {errorMsg && (
          <div
            style={{
              background: "#ffe5e5",
              color: "#a40000",
              padding: "10px 14px",
              borderRadius: 6,
              marginBottom: 16,
              fontSize: 13,
            }}
          >
            <i className="bi bi-exclamation-triangle"></i> {errorMsg}
          </div>
        )}

        {loading ? (
          <div style={{ padding: 30, textAlign: "center", color: "#718096" }}>
            Loading permissions for <strong>{selectedRole}</strong>…
          </div>
        ) : (
          <>
            {MODULE_GROUPS.map((group) => (
              <div className="role-permissions__group" key={group.title}>
                <div className="role-permissions__group-heading">
                  <div className="role-permissions__group-title">
                    <span className="role-permissions__group-icon">
                      <i className="bi bi-grid"></i>
                    </span>
                    <h4>{group.title}</h4>
                    <span className="role-permissions__count">
                      {getGroupSelectedCount(group)}/
                      {getGroupTotalCount(group)}
                    </span>
                  </div>
                  <label className="role-permissions__group-select">
                    <input
                      type="checkbox"
                      checked={isGroupFullySelected(group)}
                      onChange={(e) =>
                        handleGroupChange(group, e.target.checked)
                      }
                    />
                    <span>Select All</span>
                  </label>
                </div>

                <div className="role-permissions__table-wrapper">
                  <table className="role-permissions__table">
                    <thead>
                      <tr>
                        <th className="role-permissions__module-column">
                          Module Name
                        </th>
                        {ACTIONS.map((action) => (
                          <th key={action}>
                            {action.charAt(0).toUpperCase() + action.slice(1)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {group.modules.map((module) => (
                        <tr key={module.id}>
                          <td className="role-permissions__module-name">
                            {module.name}
                          </td>
                          {ACTIONS.map((action) => {
                            const allowed = isActionAllowed(module.id, action);
                            return (
                              <td key={action}>
                                <input
                                  type="checkbox"
                                  className="role-permissions__checkbox"
                                  aria-label={`${module.name} ${action}`}
                                  checked={
                                    currentPermissions[module.id]?.[action] ||
                                    false
                                  }
                                  disabled={!allowed || saving}
                                  onChange={(e) =>
                                    handlePermissionChange(
                                      module.id,
                                      action,
                                      e.target.checked
                                    )
                                  }
                                  style={{
                                    opacity: allowed ? 1 : 0.2,
                                    cursor: allowed ? "pointer" : "not-allowed",
                                  }}
                                  title={
                                    !allowed
                                      ? `Not applicable for ${module.name}`
                                      : undefined
                                  }
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </>
        )}

        <div className="role-permissions__footer">
          <div className="role-permissions__message">
            {message && (
              <span>
                <i className="bi bi-check-circle-fill"></i> {message}
              </span>
            )}
          </div>
          <div className="role-permissions__buttons">
            <button
              type="button"
              className="role-permissions__reset-btn"
              onClick={handleReset}
              disabled={loading || saving}
            >
              <i className="bi bi-arrow-counterclockwise"></i> Reset
            </button>
            <button
              type="button"
              className="role-permissions__save-btn"
              onClick={handleSave}
              disabled={loading || saving}
            >
              <i className="bi bi-save"></i>{" "}
              {saving ? "Saving…" : "Save Permissions"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default RolePermissions;