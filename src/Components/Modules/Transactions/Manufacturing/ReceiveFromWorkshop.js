import React, { useEffect, useState } from "react";
import { Modal, Form } from "react-bootstrap";
import axios from "axios";
import Swal from "sweetalert2";
import baseURL from "../../../../Url/NodeBaseURL";
import { FaEdit, FaTrash, FaCheck, FaTimes } from "react-icons/fa";
import "./ReceiveFromWorkshop.css";

const WORKER_GROUP = "Employee Compensation";
const norm = (v) => String(v || "").trim().toLowerCase();
const num = (v) => Number(v) || 0;
const wt = (v) => (v === null || v === undefined || v === "" ? "-" : num(v).toFixed(3));
const itemName = (it) => it.item_name || it.product_name || "-";
const isReceived = (it) =>
  it.receiving_item_wt !== null && it.receiving_item_wt !== undefined;

// "22 KT" -> 91.67, "92.5" -> 92.5 (how Purity is stored in stock)
const purityToPercent = (p) => {
  const str = String(p || "");
  const kt = str.match(/(\d+(?:\.\d+)?)\s*k/i);
  if (kt) return Math.round((parseFloat(kt[1]) / 24) * 10000) / 100;
  const n = parseFloat(str);
  return isNaN(n) ? str : n;
};

// Find the worker for an order: by id, then name, then mobile.
const findWorker = (row, list) => {
  const byId = list.find((w) => String(w.account_id) === String(row.customer_id));
  if (byId) return byId;
  const names = [row.worker_name, row.account_name].filter(Boolean).map(norm);
  const byName = list.find((w) => names.includes(norm(w.account_name)));
  if (byName) return byName;
  const mob = String(row.mobile || "").trim();
  return mob ? list.find((w) => String(w.mobile || "").trim() === mob) : null;
};

// Sub Category is no longer shown, so match it by name. No guessing.
const findSubCategory = (it, subs) => {
  const names = [it.sub_category, it.product_name, it.item_name].filter(Boolean).map(norm);
  const matches = subs.filter((s) => names.includes(norm(s.sub_category_name)));
  return (
    matches.find((s) => norm(s.category) === norm(it.category)) || matches[0] || null
  );
};

// Creates the stock row(s), using the weight actually received
const addToStock = (it, sub, received) => {
  const pcs = Math.max(1, Math.floor(num(it.qty)) || 1);
  const per = (v, d = 3) => (num(v) / pcs).toFixed(d);
  const stoneTotal = Math.min(num(it.stone_weight), received);
  const gross = per(received);
  const net = per(received - stoneTotal);

  return axios.post(`${baseURL}/post/opening-tags-entry`, {
    tag_id: null,
    product_id: null,
    account_name: "---",
    invoice: "---",
    Pricing: "By Weight",
    category: it.category || sub.category,
    sub_category: sub.sub_category_name,
    subcategory_id: sub.subcategory_id,
    design_master: it.design_name || "",
    Prefix: sub.prefix,
    item_prefix: sub.prefix,
    metal_type: it.metal_type || sub.metal_type,
    Purity: purityToPercent(it.purity),
    printing_purity: it.purity,
    pur_Purity: it.purity,
    Gross_Weight: gross,
    Stones_Weight: per(stoneTotal),
    Stones_Price: 0,
    deduct_st_Wt: "Yes",
    Weight_BW: net,
    Wastage_On: "Gross Weight",
    Wastage_Percentage: 0,
    WastageWeight: "0.000",
    TotalWeight_AW: net,
    Making_Charges_On: "MC / Piece",
    MC_Per_Gram: 0,
    Making_Charges: per(it.making_charges, 2),
    rate: it.rate,
    tax_amt: per(it.tax_amt, 2),
    total_price: per(it.total_price, 2),
    pur_Gross_Weight: gross,
    pur_Weight_BW: net,
    pur_TotalWeight_AW: net,
    size: it.size || "",
    HUID_No: "N/A",
    Status: "Available",
    Source: "Manufacturing",
    Stock_Point: "Display Floor1",
    pcs,
  });
};

const ReceiveFromWorkshop = ({ row, canEdit, onClose, onSaved }) => {
  const [items, setItems] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [workerId, setWorkerId] = useState("");
  const [active, setActive] = useState(null); // item open in the second popup
  const [receivingWt, setReceivingWt] = useState("");
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState(null);
  const [editBuf, setEditBuf] = useState({ qty: "", gross_weight: "" });

  useEffect(() => {
    const load = async () => {
      try {
        const [det, sub, acc] = await Promise.all([
          axios.get(`${baseURL}/get-manufacturing-details/${row.order_number}`),
          axios.get(`${baseURL}/get/subcategories`),
          axios.get(`${baseURL}/get/account-details`),
        ]);
        const list = acc.data.filter((a) => a.account_group === WORKER_GROUP);
        setItems(det.data.repeatedData || []);
        setSubcategories(sub.data || []);
        setWorkers(list);
        setWorkerId(findWorker(row, list)?.account_id || "");
      } catch (e) {
        console.error(e);
        Swal.fire("Error", "Failed to load details.", "error");
        onClose();
      }
    };
    load();
    // load once for the order that was opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row.order_number]);

  const worker = workers.find((w) => String(w.account_id) === String(workerId));

  const openItem = (it) => {
    setActive(it);
    setReceivingWt(isReceived(it) ? it.receiving_item_wt : "");
  };

  const reloadItems = async () => {
    const res = await axios.get(`${baseURL}/get-manufacturing-details/${row.order_number}`);
    setItems(res.data.repeatedData || []);
  };

  const startEdit = (it) => {
    setEditId(it.id);
    setEditBuf({ qty: it.qty || 1, gross_weight: it.gross_weight });
  };

  const saveEdit = async (it) => {
    const qty = Number(editBuf.qty);
    const gross = Number(editBuf.gross_weight);
    if (!Number.isInteger(qty) || qty < 1) {
      Swal.fire("Invalid Pcs", "Pcs must be a whole number, at least 1.", "warning");
      return;
    }
    if (!(gross > num(it.stone_weight))) {
      Swal.fire("Invalid weight", "Gross weight must be more than 0 and more than Stone Wt.", "warning");
      return;
    }
    try {
      await axios.put(`${baseURL}/manufacturing-item/${it.id}`, { qty, gross_weight: gross });
      setEditId(null);
      await reloadItems();
      onSaved();
    } catch (e) {
      console.error(e);
      Swal.fire("Error", e.response?.data?.message || "Could not update.", "error");
    }
  };

  const deleteItem = async (it) => {
    const r = await Swal.fire({
      title: "Delete this item?",
      text: `${itemName(it)} will be permanently removed from ${row.order_number}.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      confirmButtonText: "Yes, delete",
    });
    if (!r.isConfirmed) return;
    try {
      const res = await axios.delete(`${baseURL}/manufacturing-item/${it.id}`);
      onSaved();
      if (res.data.order_completed) onClose();
      else await reloadItems();
    } catch (e) {
      console.error(e);
      Swal.fire("Error", e.response?.data?.message || "Could not delete.", "error");
    }
  };

  const given = num(active?.gross_weight);
  const returnWt =
    receivingWt === "" ? "" : (given - num(receivingWt)).toFixed(3);
  const readOnly = !canEdit || (active && isReceived(active));

  // Replace the whole handleSave function with this
  const handleSave = async () => {
    if (saving) return;
    if (!worker) {
      Swal.fire("Select worker", "Close this popup and select a worker.", "warning");
      return;
    }
    const received = num(receivingWt);
    if (received <= 0 || received > given) {
      Swal.fire(
        "Invalid weight",
        `Receiving Item Wt must be more than 0 and not more than ${given.toFixed(3)}.`,
        "warning"
      );
      return;
    }

    setSaving(true);
    let result;
    try {
      // The server refuses a second receive
      const res = await axios.put(`${baseURL}/receive-manufacturing-item/${active.id}`, {
        receiving_item_wt: received,
        worker_name: worker.account_name,
      });
      result = res.data;
    } catch (e) {
      console.error(e);
      Swal.fire("Error", e.response?.data?.message || "Could not save.", "error");
      setSaving(false);
      return;
    }

    // Stock is now added from Manufacturing > Tag Entry
    setItems((prev) =>
      prev.map((x) =>
        x.id === active.id
          ? {
              ...x,
              receiving_item_wt: received,
              receiving_return_wt: result.receiving_return_wt,
            }
          : x
      )
    );
    setSaving(false);
    setActive(null);
    onSaved();

    if (result.order_completed) onClose();
  };

  const iconButton = (label, tone, Icon, onClick, disabled = false) => (
    <button
      type="button"
      className={`rfw-icon-btn rfw-icon-btn--${tone}`}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon />
    </button>
  );

  const stat = (label, value) => (
    <div className="rfw-stat">
      <span className="rfw-label">{label}</span>
      <span className="rfw-stat-value">{value}</span>
    </div>
  );

  return (
    <>
      {/* First popup */}
      <Modal show={!active} onHide={onClose} size="lg" centered className="rfw-modal">
        <Modal.Header closeButton className="rfw-header">
          <Modal.Title className="rfw-title">Receive from Workshop</Modal.Title>
        </Modal.Header>
        <Modal.Body className="rfw-body">
          <div className="rfw-summary">
            <div>
              <span className="rfw-label">Manufacturing No.</span>
              <span className="rfw-value">{row.order_number}</span>
            </div>
            <div>
              <span className="rfw-label">Account</span>
              <span className="rfw-value">{row.account_name}</span>
            </div>
            <div>
              <span className="rfw-label">Worker</span>
              {worker ? (
                <span className="rfw-value">{worker.account_name}</span>
              ) : (
                <Form.Select
                  size="sm"
                  className="rfw-worker-select"
                  aria-label="Worker"
                  value={workerId}
                  onChange={(e) => setWorkerId(e.target.value)}
                >
                  <option value="">Select Worker</option>
                  {workers.map((w) => (
                    <option key={w.account_id} value={w.account_id}>
                      {w.account_name}
                    </option>
                  ))}
                </Form.Select>
              )}
            </div>
            <div>
              <span className="rfw-label">Worker Mobile</span>
              <span className="rfw-value">{worker?.mobile || row.mobile || "-"}</span>
            </div>
          </div>

          <div className="rfw-table-wrap">
            <table className="rfw-table">
              <thead>
                <tr>
                  <th>Item Name</th>
                  <th>Metal</th>
                  <th className="rfw-num">Pcs</th>
                  <th className="rfw-num">Gross Weight (Giving)</th>
                  <th className="rfw-actions-head">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => {
                  const editing = editId === it.id;
                  const locked = !canEdit || isReceived(it);
                  const lockedTitle = isReceived(it) ? "Already received" : "No permission";
                  const input = (name, label, step) => (
                    <Form.Control
                      size="sm"
                      type="number"
                      step={step}
                      aria-label={label}
                      className="rfw-edit-input"
                      value={editBuf[name]}
                      onChange={(e) => setEditBuf({ ...editBuf, [name]: e.target.value })}
                    />
                  );
                  return (
                    <tr key={it.id}>
                      <td className="rfw-item-name">{itemName(it)}</td>
                      <td>{it.metal_type}</td>
                      <td className="rfw-num">{editing ? input("qty", "Pcs", "1") : it.qty || 1}</td>
                      <td className="rfw-num">
                        {editing
                          ? input("gross_weight", "Gross Weight", "0.001")
                          : wt(it.gross_weight)}
                      </td>
                      <td>
                        <div className="rfw-actions">
                          {editing ? (
                            <>
                              {iconButton("Save", "save", FaCheck, () => saveEdit(it))}
                              {iconButton("Cancel", "cancel", FaTimes, () => setEditId(null))}
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className={`rfw-btn rfw-btn--row ${
                                  isReceived(it) ? "rfw-btn--done" : "rfw-btn--primary"
                                }`}
                                onClick={() => openItem(it)}
                              >
                                {isReceived(it) ? "View" : "Received"}
                              </button>
                              {iconButton(locked ? lockedTitle : "Edit", "edit", FaEdit, () => startEdit(it), locked)}
                              {iconButton(locked ? lockedTitle : "Delete", "delete", FaTrash, () => deleteItem(it), locked)}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Modal.Body>
        <Modal.Footer className="rfw-footer">
          <button type="button" className="rfw-btn rfw-btn--secondary" onClick={onClose}>
            Close
          </button>
        </Modal.Footer>
      </Modal>

      {/* Second popup */}
      <Modal
        show={!!active}
        onHide={() => !saving && setActive(null)}
        centered
        className="rfw-modal rfw-receive-modal"
      >
        <Modal.Header closeButton className="rfw-header">
          <Modal.Title className="rfw-title">Received Item</Modal.Title>
        </Modal.Header>
        <Modal.Body className="rfw-body">
          {active && (
            <>
              <div className="rfw-stats">
                {stat("Given Gross Wt", wt(active.gross_weight))}
                {stat("Estimated Wt", wt(active.estimated_weight))}
              </div>

              <Form.Group controlId="rfw-receiving-wt" className="rfw-entry">
                <Form.Label className="rfw-label">Receiving Item Wt</Form.Label>
                <Form.Control
                  type="number"
                  step="0.001"
                  min="0"
                  autoFocus
                  placeholder="0.000"
                  className="rfw-entry-input"
                  value={receivingWt}
                  readOnly={readOnly}
                  onChange={(e) => setReceivingWt(e.target.value)}
                />
              </Form.Group>

              <div className={`rfw-return ${Number(returnWt) < 0 ? "rfw-return--error" : ""}`}>
                <span className="rfw-label">Receiving Return Wt</span>
                <span className="rfw-stat-value">{returnWt === "" ? "-" : returnWt}</span>
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer className="rfw-footer">
          <button
            type="button"
            className="rfw-btn rfw-btn--secondary"
            onClick={() => setActive(null)}
            disabled={saving}
          >
            Close
          </button>
          {!readOnly && (
            <button
              type="button"
              className="rfw-btn rfw-btn--primary"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          )}
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default ReceiveFromWorkshop;