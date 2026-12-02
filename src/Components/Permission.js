import React, { useEffect, useState } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import baseURL from "../Url/NodeBaseURL";

const BRAND = "#a36e29";

const toBool = (v) => v === true || v === 1 || v === "1" || v === "true";

const styles = {
  page: {
    width: "100%",
    padding: "110px 20px 30px 20px", // space so the fixed navbar doesn't cover it
    boxSizing: "border-box",
  },
  card: {
    maxWidth: "760px",
    margin: "0 auto",
    background: "#ffffff",
    borderRadius: "12px",
    borderTop: `4px solid ${BRAND}`,
    boxShadow: "0 4px 18px rgba(0, 0, 0, 0.08)",
    overflow: "hidden",
    boxSizing: "border-box",
  },
  head: {
    padding: "20px 28px",
    background: "#faf5ee",
    borderBottom: "1px solid #eeeeee",
  },
  heading: {
    margin: 0,
    color: BRAND,
    fontWeight: 700,
    fontSize: "22px",
  },
  subheading: {
    margin: "4px 0 0 0",
    color: "#777777",
    fontSize: "13px",
  },
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "24px",
    padding: "22px 28px",
  },
  rowText: {
    flex: "1 1 260px",
    minWidth: 0,
  },
  rowTitle: {
    fontSize: "16px",
    fontWeight: 600,
    color: "#222222",
    marginBottom: "4px",
  },
  rowDesc: {
    fontSize: "13px",
    color: "#666666",
    maxWidth: "480px",
    lineHeight: 1.5,
  },
  badge: {
    display: "inline-block",
    marginLeft: "10px",
    padding: "2px 10px",
    borderRadius: "12px",
    fontSize: "11px",
    fontWeight: 600,
    verticalAlign: "middle",
  },
  badgeOn: { background: "#e6f6ec", color: "#1e8e4a" },
  badgeOff: { background: "#f3f3f3", color: "#888888" },
  switchBtn: {
    position: "relative",
    width: "52px",
    height: "28px",
    flexShrink: 0,
    border: "none",
    padding: 0,
    margin: 0,
    borderRadius: "28px",
    cursor: "pointer",
    transition: "background 0.25s",
  },
  switchKnob: {
    position: "absolute",
    top: "3px",
    left: "3px",
    width: "22px",
    height: "22px",
    background: "#ffffff",
    borderRadius: "50%",
    boxShadow: "0 1px 3px rgba(0, 0, 0, 0.3)",
    transition: "transform 0.25s",
  },
  footer: {
    display: "flex",
    justifyContent: "flex-end",
    padding: "16px 28px",
    background: "#fafafa",
    borderTop: "1px solid #eeeeee",
  },
  saveBtn: {
    border: "none",
    borderRadius: "6px",
    padding: "8px 26px",
    fontWeight: 600,
    fontSize: "14px",
    color: "#ffffff",
    background: BRAND,
  },
  message: {
    padding: "28px",
    color: "#666666",
  },
  messageError: {
    padding: "28px",
    color: "#c0392b",
  },
};

const Permission = () => {
  const [salesInvoice, setSalesInvoice] = useState(false);
  const [initialValue, setInitialValue] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchPermission = async () => {
      try {
        const res = await axios.get(`${baseURL}/permissions/sales_invoice`);
        if (!active) return;
        const value = toBool(res.data?.is_enabled);
        setSalesInvoice(value);
        setInitialValue(value);
      } catch (err) {
        console.error("Error fetching permission:", err);
        if (active) {
          setLoadError("Could not load permissions. Please check the server.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchPermission();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await axios.put(`${baseURL}/permissions/sales_invoice`, {
        is_enabled: salesInvoice,
      });
      setInitialValue(salesInvoice);
      Swal.fire({
        icon: "success",
        title: "Permission saved",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error("Error saving permission:", err);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Could not save permission. Please try again.",
        confirmButtonColor: BRAND,
      });
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = salesInvoice !== initialValue;
  const saveDisabled = saving || !hasChanges;

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.head}>
          <h4 style={styles.heading}>Add Permission</h4>
          <p style={styles.subheading}>
            Control special actions that are normally restricted.
          </p>
        </div>

        {loading ? (
          <div style={styles.message}>Loading...</div>
        ) : loadError ? (
          <div style={styles.messageError}>{loadError}</div>
        ) : (
          <>
            <div style={styles.row}>
              <div style={styles.rowText}>
                <div style={styles.rowTitle}>
                  Sales Invoice
                  <span
                    style={{
                      ...styles.badge,
                      ...(salesInvoice ? styles.badgeOn : styles.badgeOff),
                    }}
                  >
                    {salesInvoice ? "Enabled" : "Disabled"}
                  </span>
                </div>
                <div style={styles.rowDesc}>
                  When enabled, the invoice PDF is generated even if the payment
                  received is less than the Net Payable Amount. When disabled,
                  the invoice is generated only when the payment fully covers
                  the Net Payable Amount.
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={salesInvoice}
                aria-label="Toggle Sales Invoice permission"
                onClick={() => setSalesInvoice((prev) => !prev)}
                style={{
                  ...styles.switchBtn,
                  background: salesInvoice ? BRAND : "#cccccc",
                }}
              >
                <span
                  style={{
                    ...styles.switchKnob,
                    transform: salesInvoice
                      ? "translateX(24px)"
                      : "translateX(0)",
                  }}
                />
              </button>
            </div>

            <div style={styles.footer}>
              <button
                type="button"
                onClick={handleSave}
                disabled={saveDisabled}
                style={{
                  ...styles.saveBtn,
                  opacity: saveDisabled ? 0.5 : 1,
                  cursor: saveDisabled ? "not-allowed" : "pointer",
                }}
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Permission;