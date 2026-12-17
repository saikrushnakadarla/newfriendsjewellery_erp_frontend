import React, { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEye, FaTrash, FaEdit, FaPrint, FaCheck, FaTimes } from "react-icons/fa";
import { Button, Row, Col, Modal, Table, Form } from "react-bootstrap";
import axios from "axios";
import baseURL from "../../../../Url/NodeBaseURL";
import Swal from "sweetalert2";
import { pdf } from "@react-pdf/renderer";
import ManufacturingInvoice from "./TaxInvoiceA4";
import usePermission from "../../../../Components/hooks/usePermissions";

// Must match the id in Role Permissions page, backend MODULES list and Navbar.
const PERMISSION_MODULE = "manufacture";

// Statuses after which stock can no longer be received
const LOCKED_STATUSES = ["Completed", "Delivered", "Cancelled"];

// ---- Receive from Workshop ----
const WORKER_GROUP = "Employee Compensation";
const RECEIVE_ACTION = "Receive from Workshop";
const RECEIVED_STATUS = "Completed"; // status saved once stock has been created
const norm = (v) => String(v || "").trim().toLowerCase();
const num = (v) => Number(v) || 0;

// "22 KT" -> 92, "24 KT" -> 100, "92.5" -> 92.5 (how Purity is stored in stock)
const purityToPercent = (p) => {
  const str = String(p || "");
  const kt = str.match(/(\d+(?:\.\d+)?)\s*k/i);
  if (kt) return Math.round((parseFloat(kt[1]) / 24) * 100 * 100) / 100;
  const n = parseFloat(str);
  return isNaN(n) ? str : n;
};

const formatDate = (d) => {
  if (!d) return "";
  const x = new Date(d);
  if (isNaN(x.getTime())) return d;
  return `${String(x.getDate()).padStart(2, "0")}-${String(
    x.getMonth() + 1
  ).padStart(2, "0")}-${x.getFullYear()}`;
};

// Find the worker for an order: by id, then name, then mobile.
const findWorkerForRow = (row, list) => {
  if (!row || !list?.length) return null;

  for (const id of [row.worker_id, row.customer_id].filter(Boolean)) {
    const w = list.find((x) => String(x.account_id) === String(id));
    if (w) return w;
  }

  const names = [row.worker_name, row.account_name].filter(Boolean).map(norm);
  const byName = list.find((x) => names.includes(norm(x.account_name)));
  if (byName) return byName;

  const mob = String(row.mobile || row.worker_mobile || "").trim();
  return mob
    ? list.find((x) => String(x.mobile || "").trim() === mob) || null
    : null;
};

const ManufacturingTable = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  // View modal
  const [showModal, setShowModal] = useState(false);
  const [orderDetails, setOrderDetails] = useState(null);

  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission(PERMISSION_MODULE);

  const initialSearchValue = location.state?.mobile || "";

  // Receive from Workshop modal state
  const [workers, setWorkers] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [receiveRow, setReceiveRow] = useState(null);
  const [receiveItems, setReceiveItems] = useState([]);
  const [receiveWorkerId, setReceiveWorkerId] = useState("");
  const [isReceiving, setIsReceiving] = useState(false);

  // inline edit of a product row inside the receive modal
  const [editIdx, setEditIdx] = useState(null);
  const [editBuf, setEditBuf] = useState({});

  useEffect(() => {
    axios
      .get(`${baseURL}/get/account-details`)
      .then((res) =>
        setWorkers(res.data.filter((a) => a.account_group === WORKER_GROUP))
      )
      .catch((e) => console.error("Error fetching workers:", e));
  }, []);

  const getWorker = (id) =>
    workers.find((w) => String(w.account_id) === String(id));

  /* ------------------------------ data ------------------------------ */
  const fetchData = async () => {
    try {
      const res = await axios.get(`${baseURL}/get-unique-manufacturing-details`);
      setData(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      console.error("Error fetching manufacturing:", e);
      Swal.fire("Error", "Failed to load manufacturing list.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchDetails = (order_number) =>
    axios.get(`${baseURL}/get-manufacturing-details/${order_number}`);

  /* ---------------------------- status flow ---------------------------- */
  // The Update Status dropdown has a single action: Receive from Workshop
  const handleActionChange = (order_number, action) => {
    if (!canEdit || action !== RECEIVE_ACTION) return;
    openReceiveModal(order_number);
  };

  /* ------------------------ receive from workshop ------------------------ */
  const openReceiveModal = async (order_number) => {
    const row = data.find((r) => r.order_number === order_number);

    // Stock rows are saved with invoice "---", so the order status is the guard.
    if (LOCKED_STATUSES.includes(row?.manufacturing_status)) {
      Swal.fire(
        "Already received",
        `Stock for ${order_number} has already been added.`,
        "info"
      );
      return;
    }

    try {
      const [det, subRes, accRes] = await Promise.all([
        fetchDetails(order_number),
        axios.get(`${baseURL}/get/subcategories`),
        // load workers here too if the list has not arrived yet
        workers.length
          ? Promise.resolve(null)
          : axios.get(`${baseURL}/get/account-details`),
      ]);

      const workerList = accRes
        ? accRes.data.filter((a) => a.account_group === WORKER_GROUP)
        : workers;
      if (accRes) setWorkers(workerList);

      const subs = subRes.data || [];
      setSubcategories(subs);

      const items = (det.data.repeatedData || []).map((p) => {
        const nm = norm(p.sub_category || p.product_name);
        const match =
          subs.find(
            (s) =>
              norm(s.sub_category_name) === nm &&
              (!p.category || norm(s.category) === norm(p.category))
          ) || subs.find((s) => norm(s.sub_category_name) === nm);
        return { ...p, sub_name: match?.sub_category_name || "" };
      });

      // Worker is auto-selected from the order (id -> name -> mobile)
      const w =
        findWorkerForRow(row, workerList) ||
        findWorkerForRow({ ...row, ...det.data.uniqueData }, workerList);

      setReceiveWorkerId(w?.account_id || "");
      setReceiveRow(row);
      setReceiveItems(items);
      setEditIdx(null);
      setShowReceiveModal(true);
    } catch (e) {
      console.error(e);
      Swal.fire("Error", "Failed to load details.", "error");
    }
  };

  const closeReceiveModal = () => {
    setShowReceiveModal(false);
    setReceiveRow(null);
    setReceiveItems([]);
    setReceiveWorkerId("");
    setEditIdx(null);
  };

  /* ---------- edit / delete a product row inside the receive modal ---------- */
  const startEditItem = (idx) => {
    const it = receiveItems[idx];
    setEditBuf({
      pcs: it.pcs ?? it.qty ?? 1,
      gross_weight: it.gross_weight,
      total_weight_av: it.total_weight_av,
      total_price: it.total_price,
    });
    setEditIdx(idx);
  };

  const saveEditItem = () => {
    const pcs = Math.floor(num(editBuf.pcs));
    if (pcs < 1) {
      Swal.fire("Invalid Pcs", "Pcs must be at least 1.", "warning");
      return;
    }
    if (num(editBuf.gross_weight) <= 0) {
      Swal.fire("Invalid weight", "Gross weight must be greater than 0.", "warning");
      return;
    }

    setReceiveItems((prev) =>
      prev.map((x, i) =>
        i === editIdx
          ? {
              ...x,
              ...editBuf,
              pcs,
              // keep Net Wt valid if it was left blank
              total_weight_av:
                editBuf.total_weight_av === "" ||
                editBuf.total_weight_av === null ||
                editBuf.total_weight_av === undefined
                  ? editBuf.gross_weight
                  : editBuf.total_weight_av,
            }
          : x
      )
    );
    setEditIdx(null);
  };

  const deleteItem = async (idx) => {
    const r = await Swal.fire({
      title: "Remove this product?",
      text: "It will not be added to stock.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, remove",
    });
    if (!r.isConfirmed) return;
    setReceiveItems((prev) => prev.filter((_, i) => i !== idx));
    setEditIdx(null);
  };

  const handleReceiveSubmit = async () => {
    if (isReceiving || !receiveRow) return;

    if (!receiveWorkerId) {
      Swal.fire("Select worker", "Please select a worker.", "warning");
      return;
    }
    if (editIdx !== null) {
      Swal.fire("Save your edit", "Please save or cancel the row you are editing.", "warning");
      return;
    }
    if (receiveItems.length === 0) {
      Swal.fire("Nothing to receive", "No products found for this order.", "warning");
      return;
    }
    const missing = receiveItems.filter(
      (i) => !subcategories.find((s) => s.sub_category_name === i.sub_name)
    );
    if (missing.length > 0) {
      Swal.fire(
        "Sub Category required",
        "Please select a Sub Category for every product.",
        "warning"
      );
      return;
    }

    const worker = getWorker(receiveWorkerId);
    const order_number = receiveRow.order_number;
    const total = receiveItems.length;
    let posted = 0;

    setIsReceiving(true);
    try {
      // POST every product to the same API TagEntry uses -> appears in StockEntryTable.
      // The API creates `pcs` rows (one barcode each), so values are sent per piece.
      for (const it of receiveItems) {
        const sub = subcategories.find((s) => s.sub_category_name === it.sub_name);
        const pcs = Math.max(1, num(it.pcs ?? it.qty) || 1);
        const per = (v, d = 3) => (num(v) / pcs).toFixed(d);
        const gross = per(it.gross_weight);
        const stone = per(it.stone_weight);

        const payload = {
          tag_id: null,
          product_id: null,
          account_name: "---", // not stored for manufacturing stock
          invoice: "---", // not stored for manufacturing stock
          Pricing: "By Weight",
          category: it.category || sub.category,
          sub_category: sub.sub_category_name,
          subcategory_id: sub.subcategory_id,
          design_master: it.design_master || "",
          Prefix: sub.prefix,
          item_prefix: sub.prefix,
          metal_type: it.metal_type || sub.metal_type,
          Purity: purityToPercent(it.purity),
          printing_purity: it.purity,
          pur_Purity: it.purity,
          Gross_Weight: gross,
          Stones_Weight: stone,
          Stones_Price: 0,
          deduct_st_Wt: "Yes",
          Weight_BW: (num(gross) - num(stone)).toFixed(3),
          Wastage_On: "Gross Weight",
          Wastage_Percentage: 0,
          WastageWeight: per(it.wastage_weight),
          TotalWeight_AW: per(it.total_weight_av || it.gross_weight),
          Making_Charges_On: "MC / Piece",
          MC_Per_Gram: 0,
          Making_Charges: per(it.making_charges, 2),
          rate: it.rate,
          tax_amt: per(it.tax_amt, 2),
          total_price: per(it.total_price, 2),
          pur_Gross_Weight: gross,
          pur_Weight_BW: (num(gross) - num(stone)).toFixed(3),
          pur_TotalWeight_AW: per(it.total_weight_av || it.gross_weight),
          size: it.size || "",
          HUID_No: "N/A",
          Status: "Available",
          Source: "Manufacturing",
          Stock_Point: "Display Floor1",
          pcs,
        };

        await axios.post(`${baseURL}/post/opening-tags-entry`, payload, {
          headers: { "Content-Type": "application/json" },
        });
        posted += 1;
      }
    } catch (e) {
      console.error("Stock post failed:", e);
      // keep only the items NOT yet posted so a retry never creates duplicates
      setReceiveItems((prev) => prev.slice(posted));
      Swal.fire(
        "Error",
        `Added ${posted} of ${total} products to stock before an error occurred. ` +
          `Fix the issue and press Submit again - already added products will not be repeated.`,
        "error"
      );
      setIsReceiving(false);
      return;
    }

    // All stock rows created -> mark order as received (worker is saved here)
    try {
      await axios.put(`${baseURL}/update-manufacturing-status`, {
        order_number,
        manufacturing_status: RECEIVED_STATUS,
        worker_id: Number(receiveWorkerId),
        worker_name: worker?.account_name || null,
        worker_mobile: worker?.mobile || null,
      });

      // instant UI update ...
      setData((prev) =>
        prev.map((r) =>
          r.order_number === order_number
            ? {
                ...r,
                manufacturing_status: RECEIVED_STATUS,
                worker_name: worker?.account_name || r.worker_name,
              }
            : r
        )
      );
      // ... then sync with what is really stored in the database
      fetchData();

      Swal.fire("Success", "Received from Workshop and added to Stock.", "success");
    } catch (e) {
      console.error(e);
      Swal.fire(
        "Warning",
        "Stock was added, but the order status could not be updated. Please set it to Completed manually.",
        "warning"
      );
    } finally {
      setIsReceiving(false);
      closeReceiveModal();
    }
  };

  /* ------------------------------ actions ------------------------------ */
  const handleViewDetails = async (order_number) => {
    try {
      const res = await fetchDetails(order_number);
      setOrderDetails(res.data);
      setShowModal(true);
    } catch (e) {
      console.error(e);
      Swal.fire("Error", "Failed to load details.", "error");
    }
  };

  const handlePrint = async (row) => {
    try {
      const res = await fetchDetails(row.order_number);
      const details = {
        ...row,
        ...res.data.uniqueData,
        manufacturing_status: row.manufacturing_status,
        worker_name: row.worker_name || row.account_name,
      };
      const blob = await pdf(
        <ManufacturingInvoice
          details={details}
          items={res.data.repeatedData}
          oldItems={res.data.oldItems}
        />
      ).toBlob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `Manufacturing_${row.order_number}.pdf`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (e) {
      console.error("PDF error:", e);
      Swal.fire("Error", "Failed to generate PDF.", "error");
    }
  };

  const handleEdit = async (row) => {
    if (!canEdit) return;

    const r = await Swal.fire({
      title: "Are you sure?",
      text: "Do you want to edit this record?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, go ahead!",
    });
    if (!r.isConfirmed) return;

    try {
      const res = await fetchDetails(row.order_number);

      // The form reads `manufacturingData` (and fetches by order_number as a fallback).
      navigate("/manufacturing", {
        state: {
          order_number: row.order_number,
          mobile: row.mobile,
          advance_amt: row.advance_amt,
          manufacturingData: res.data,
        },
      });
    } catch (e) {
      console.error(e);
      Swal.fire("Error", "Unable to fetch details. Please try again.", "error");
    }
  };

  const handleDelete = async (order_number) => {
    if (!canDelete) return;

    const r = await Swal.fire({
      title: "Are you sure?",
      text: `Do you really want to delete manufacturing ${order_number}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, delete it!",
    });
    if (!r.isConfirmed) return;

    try {
      const res = await axios.delete(
        `${baseURL}/manufacturing-details/${order_number}`
      );
      Swal.fire("Deleted!", res.data?.message || "Record deleted.", "success");
      setData((p) => p.filter((i) => i.order_number !== order_number));
    } catch (e) {
      console.error(e);
      Swal.fire(
        "Error",
        e.response?.data?.message || "Failed to delete.",
        "error"
      );
    }
  };

  const closeViewModal = () => {
    setShowModal(false);
    setOrderDetails(null);
  };

  /* ------------------------------ columns ------------------------------ */
  const columns = useMemo(() => {
    const cols = [
      { Header: "SI", Cell: ({ row }) => row.index + 1 },
      { Header: "Date", accessor: "date", Cell: ({ value }) => formatDate(value) },
      {
        Header: "Worker",
        id: "worker_name",
        accessor: (row) => row.worker_name || row.account_name || "-",
      },
      { Header: "Mobile", accessor: "mobile" },
      { Header: "Manufacturing No.", accessor: "order_number" },
      { Header: "Total Amt", accessor: "net_amount", Cell: ({ value }) => value || 0 },
      { Header: "Old Amt", accessor: "old_exchange_amt", Cell: ({ value }) => value || 0 },
      { Header: "Scheme Amt", accessor: "scheme_amt", Cell: ({ value }) => value || 0 },
      { Header: "SaleReturn Amt", accessor: "sale_return_amt", Cell: ({ value }) => value || 0 },
      { Header: "Advance Amt", accessor: "advance_amt", Cell: ({ value }) => value || 0 },
      { Header: "Net Amt", accessor: "net_bill_amount", Cell: ({ value }) => value || 0 },
      {
        Header: "Status",
        accessor: "manufacturing_status",
        Cell: ({ value }) => value || "Pending",
      },
    ];

    // Update Status dropdown - same behaviour/structure as RepairsTable
    if (canEdit) {
      cols.push({
        Header: "Update Status",
        accessor: "update_status",
        Cell: ({ row }) => {
          const status = row.original.manufacturing_status || "Pending";
          return (
            <div className="d-flex align-items-center">
              <select
                className="form-select custom-select"
                onChange={(e) => {
                  handleActionChange(row.original.order_number, e.target.value);
                  e.target.value = ""; // reset so it never shows a stale choice
                }}
                defaultValue=""
                disabled={LOCKED_STATUSES.includes(status)}
              >
                <option value="" disabled>
                  Select Status
                </option>
                <option value={RECEIVE_ACTION}>{RECEIVE_ACTION}</option>
              </select>
            </div>
          );
        },
      });
    }

    if (canView || canEdit || canDelete) {
      cols.push({
        Header: "Actions",
        accessor: "actions",
        Cell: ({ row }) => (
          <div className="d-flex align-items-center">
            {canView && (
              <FaEye
                style={{ cursor: "pointer", marginLeft: 10, color: "green" }}
                title="View"
                onClick={() => handleViewDetails(row.original.order_number)}
              />
            )}
            {canEdit && (
              <FaEdit
                style={{ cursor: "pointer", marginLeft: 10, color: "blue" }}
                title="Edit"
                onClick={() => handleEdit(row.original)}
              />
            )}
            {/* {canView && (
              <FaPrint
                style={{ cursor: "pointer", marginLeft: 10, color: "#555" }}
                title="Download PDF"
                onClick={() => handlePrint(row.original)}
              />
            )} */}
            {canDelete && (
              <FaTrash
                style={{ cursor: "pointer", marginLeft: 10, color: "red" }}
                title="Delete"
                onClick={() => handleDelete(row.original.order_number)}
              />
            )}
          </div>
        ),
      });
    }

    return cols;
    // data is a dependency so handlers/rows never act on stale state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, workers, subcategories, canView, canEdit, canDelete, canCreate]);

  // Memoized so the table does not get a brand-new array on every render
  // (a new array each render can reset the table's internal state).
  const tableData = useMemo(() => [...data].reverse(), [data]);

  /* ---------------------------- permission gates ---------------------------- */
  if (permissionLoading) {
    return <div style={{ padding: 20 }}>Loading permissions…</div>;
  }

  if (!canView) {
    return (
      <div className="main-container">
        <div className="payments-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Manufacturing.</p>
        </div>
      </div>
    );
  }

  const receiveWorker = getWorker(receiveWorkerId);

  /* -------------------------------- render -------------------------------- */
  return (
    <div className="main-container">
      <div className="payments-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Manufacturing</h3>
            {canCreate && (
              <Button
                className="create_but"
                onClick={() => navigate("/manufacturing")}
                style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
              >
                + Create
              </Button>
            )}
          </Col>
        </Row>

        {loading ? (
          <p>Loading...</p>
        ) : (
          <DataTable
            columns={columns}
            data={tableData}
            initialSearchValue={initialSearchValue}
          />
        )}
      </div>

      {/* Receive from Workshop modal */}
      <Modal show={showReceiveModal} onHide={closeReceiveModal} size="xl">
        <Modal.Header closeButton>
          <Modal.Title>Receive from Workshop</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ fontSize: "13px" }}>
          {receiveRow && (
            <>
              <Row className="mb-3">
                <Col md={4}><strong>Manufacturing No.:</strong> {receiveRow.order_number}</Col>
                <Col md={4}><strong>Account:</strong> {receiveRow.account_name}</Col>
              </Row>

              {/* Worker name + mobile are auto-filled from the order (read-only).
                  The dropdown only appears if the worker could not be matched. */}
              <Row>
                <Col md={6}>
                  <Form.Group controlId="mfg_worker_receive" className="mb-3">
                    <Form.Label><strong>Worker</strong></Form.Label>
                    {receiveWorker ? (
                      <Form.Control
                        type="text"
                        value={receiveWorker.account_name || ""}
                        readOnly
                      />
                    ) : (
                      <Form.Select
                        value={receiveWorkerId}
                        onChange={(e) => setReceiveWorkerId(e.target.value)}
                      >
                        <option value="">Select Worker</option>
                        {workers.map((w) => (
                          <option key={w.account_id} value={w.account_id}>
                            {w.account_name}
                          </option>
                        ))}
                      </Form.Select>
                    )}
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group controlId="mfg_worker_mobile_receive" className="mb-3">
                    <Form.Label><strong>Worker Mobile</strong></Form.Label>
                    <Form.Control
                      type="text"
                      value={receiveWorker?.mobile || receiveRow.mobile || ""}
                      readOnly
                    />
                  </Form.Group>
                </Col>
              </Row>

              <h5>Products to add to Stock</h5>
              <div className="table-responsive">
                <Table bordered size="sm">
                  <thead style={{ whiteSpace: "nowrap" }}>
                    <tr>
                      <th>Product</th>
                      <th>Metal</th>
                      <th>Purity</th>
                      <th>Pcs</th>
                      <th>Gross Wt</th>
                      <th>Net Wt</th>
                      <th>Total Price</th>
                      <th style={{ minWidth: 180 }}>Sub Category</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody style={{ whiteSpace: "nowrap" }}>
                    {receiveItems.map((it, idx) => {
                      const filtered = subcategories.filter(
                        (s) => !it.category || norm(s.category) === norm(it.category)
                      );
                      const options = filtered.length > 0 ? filtered : subcategories;
                      const editing = editIdx === idx;
                      return (
                        <tr key={it.id ?? idx}>
                          <td>{it.product_name}</td>
                          <td>{it.metal_type}</td>
                          <td>{it.purity}</td>
                          <td>
                            {editing ? (
                              <Form.Control
                                size="sm"
                                type="number"
                                min="1"
                                style={{ width: 70 }}
                                value={editBuf.pcs}
                                onChange={(e) => setEditBuf({ ...editBuf, pcs: e.target.value })}
                              />
                            ) : (
                              it.pcs ?? it.qty ?? 1
                            )}
                          </td>
                          <td>
                            {editing ? (
                              <Form.Control
                                size="sm"
                                type="number"
                                step="any"
                                style={{ width: 90 }}
                                value={editBuf.gross_weight}
                                onChange={(e) => setEditBuf({ ...editBuf, gross_weight: e.target.value })}
                              />
                            ) : (
                              it.gross_weight
                            )}
                          </td>
                          <td>
                            {editing ? (
                              <Form.Control
                                size="sm"
                                type="number"
                                step="any"
                                style={{ width: 90 }}
                                value={editBuf.total_weight_av}
                                onChange={(e) => setEditBuf({ ...editBuf, total_weight_av: e.target.value })}
                              />
                            ) : (
                              it.total_weight_av
                            )}
                          </td>
                          <td>
                            {editing ? (
                              <Form.Control
                                size="sm"
                                type="number"
                                step="any"
                                style={{ width: 110 }}
                                value={editBuf.total_price}
                                onChange={(e) => setEditBuf({ ...editBuf, total_price: e.target.value })}
                              />
                            ) : (
                              it.total_price
                            )}
                          </td>
                          <td>
                            <Form.Select
                              size="sm"
                              value={it.sub_name}
                              onChange={(e) =>
                                setReceiveItems((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, sub_name: e.target.value } : x))
                                )
                              }
                            >
                              <option value="">Select</option>
                              {options.map((s) => (
                                <option key={s.subcategory_id} value={s.sub_category_name}>
                                  {s.sub_category_name}
                                </option>
                              ))}
                            </Form.Select>
                          </td>
                          <td>
                            {editing ? (
                              <>
                                <FaCheck
                                  style={{ cursor: "pointer", color: "green" }}
                                  title="Save"
                                  onClick={saveEditItem}
                                />
                                <FaTimes
                                  style={{ cursor: "pointer", marginLeft: 10, color: "#555" }}
                                  title="Cancel"
                                  onClick={() => setEditIdx(null)}
                                />
                              </>
                            ) : (
                              <>
                                <FaEdit
                                  style={{ cursor: "pointer", color: "blue" }}
                                  title="Edit"
                                  onClick={() => startEditItem(idx)}
                                />
                                <FaTrash
                                  style={{ cursor: "pointer", marginLeft: 10, color: "red" }}
                                  title="Delete"
                                  onClick={() => deleteItem(idx)}
                                />
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeReceiveModal}>Close</Button>
          {canEdit && (
            <Button
              style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
              onClick={handleReceiveSubmit}
              disabled={isReceiving}
            >
              {isReceiving ? "Submitting..." : "Submit"}
            </Button>
          )}
        </Modal.Footer>
      </Modal>

      {/* View modal */}
      <Modal show={showModal} onHide={closeViewModal} size="xl" className="m-auto">
        <Modal.Header closeButton>
          <Modal.Title>Manufacturing Details</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ fontSize: "13px" }}>
          {orderDetails && (
            <>
              <h5>Customer Info</h5>
              <Table bordered>
                <tbody>
                  <tr><td>Mobile</td><td>{orderDetails.uniqueData.mobile}</td></tr>
                  <tr><td>Account Name</td><td>{orderDetails.uniqueData.account_name}</td></tr>
                  <tr><td>Email</td><td>{orderDetails.uniqueData.email}</td></tr>
                  <tr><td>Address</td><td>{orderDetails.uniqueData.address1}</td></tr>
                  <tr><td>Manufacturing No.</td><td>{orderDetails.uniqueData.order_number}</td></tr>
                  <tr><td>Total Amount</td><td>{orderDetails.uniqueData.net_amount}</td></tr>
                </tbody>
              </Table>

              <h5>Products</h5>
              <div className="table-responsive">
                <Table bordered>
                  <thead style={{ whiteSpace: "nowrap", fontSize: "13px" }}>
                    <tr>
                      <th>Bar Code</th>
                      <th>Product Name</th>
                      <th>Metal Type</th>
                      <th>Purity</th>
                      <th>Gross Wt</th>
                      <th>Stone Wt</th>
                      <th>W.Wt</th>
                      <th>Total Wt</th>
                      <th>Size</th>
                      <th>MC</th>
                      <th>Rate</th>
                      <th>Tax Amt</th>
                      <th>Total Price</th>
                    </tr>
                  </thead>
                  <tbody style={{ whiteSpace: "nowrap", fontSize: "13px" }}>
                    {orderDetails.repeatedData?.map((p, i) => (
                      <tr key={p.id ?? i}>
                        <td>{p.code}</td>
                        <td>{p.product_name}</td>
                        <td>{p.metal_type}</td>
                        <td>{p.purity}</td>
                        <td>{p.gross_weight}</td>
                        <td>{p.stone_weight}</td>
                        <td>{p.wastage_weight}</td>
                        <td>{p.total_weight_av}</td>
                        <td>{p.size}</td>
                        <td>{p.making_charges}</td>
                        <td>{p.rate}</td>
                        <td>{p.tax_amt}</td>
                        <td>{p.total_price}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>

              {orderDetails.oldItems?.length > 0 && (
                <>
                  <h5>URD Purchase</h5>
                  <div className="table-responsive">
                    <Table bordered>
                      <thead style={{ whiteSpace: "nowrap", fontSize: "13px" }}>
                        <tr>
                          <th>Product</th>
                          <th>Metal</th>
                          <th>Purity</th>
                          <th>Gross</th>
                          <th>Dust</th>
                          <th>Net Wt</th>
                          <th>Rate</th>
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody style={{ whiteSpace: "nowrap", fontSize: "13px" }}>
                        {orderDetails.oldItems.map((o, i) => (
                          <tr key={o.id ?? i}>
                            <td>{o.product}</td>
                            <td>{o.metal}</td>
                            <td>{o.purity}</td>
                            <td>{o.gross}</td>
                            <td>{o.dust}</td>
                            <td>{o.net_wt}</td>
                            <td>{o.rate}</td>
                            <td>{o.total_amount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                </>
              )}

              {orderDetails.memberSchemes?.length > 0 && (
                <>
                  <h5>Schemes</h5>
                  <div className="table-responsive">
                    <Table bordered>
                      <thead style={{ whiteSpace: "nowrap", fontSize: "13px" }}>
                        <tr>
                          <th>Member</th>
                          <th>Number</th>
                          <th>Scheme</th>
                          <th>Paid Months</th>
                          <th>Pending Months</th>
                          <th>Paid Amount</th>
                        </tr>
                      </thead>
                      <tbody style={{ whiteSpace: "nowrap", fontSize: "13px" }}>
                        {orderDetails.memberSchemes.map((s, i) => (
                          <tr key={s.id ?? i}>
                            <td>{s.member_name}</td>
                            <td>{s.member_number}</td>
                            <td>{s.scheme_name}</td>
                            <td>{s.paid_months}</td>
                            <td>{s.pending_months}</td>
                            <td>{s.paid_amount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                </>
              )}
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeViewModal}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default ManufacturingTable;