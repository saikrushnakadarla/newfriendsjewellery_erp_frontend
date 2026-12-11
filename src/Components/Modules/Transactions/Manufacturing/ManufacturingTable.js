import React, { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEye, FaTrash, FaEdit, FaPrint } from "react-icons/fa";
import { Button, Row, Col, Modal, Table, Form } from "react-bootstrap";
import axios from "axios";
import baseURL from "../../../../Url/NodeBaseURL";
import Swal from "sweetalert2";
import { pdf } from "@react-pdf/renderer";
import ManufacturingInvoice from "./TaxInvoiceA4";
import usePermission from "../../../../Components/hooks/usePermissions";

// Same account group used by the Repairs table to list workers
const WORKER_GROUP = "Employee Compensation";

// Permission module id. Must match the id in Role Permissions page,
// backend MODULES list and the Navbar.
const PERMISSION_MODULE = "manufacture";

const ManufacturingTable = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workers, setWorkers] = useState([]);

  // View modal
  const [showModal, setShowModal] = useState(false);
  const [orderDetails, setOrderDetails] = useState(null);

  // Assign-to-worker modal
  const [showAssign, setShowAssign] = useState(false);
  const [assignOrder, setAssignOrder] = useState(null);
  const [assignWorkerId, setAssignWorkerId] = useState("");

  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission(PERMISSION_MODULE);

  const initialSearchValue = location.state?.mobile || "";

  /* ------------------------------ data ------------------------------ */
  const fetchData = async () => {
    try {
      const res = await axios.get(`${baseURL}/get-unique-order-details`);
      setData(res.data.filter((i) => i.transaction_status === "Manufacturing"));
    } catch (e) {
      console.error("Error fetching manufacturing:", e);
    } finally {
      setLoading(false);
    }
  };

  const fetchWorkers = async () => {
    try {
      const res = await axios.get(`${baseURL}/get/account-details`);
      setWorkers(res.data.filter((a) => a.account_group === WORKER_GROUP));
    } catch (e) {
      console.error("Error fetching workers:", e);
    }
  };

  useEffect(() => {
    fetchData();
    fetchWorkers();
  }, []);

  /* ---------------------------- status flow ---------------------------- */
  const updateStatus = async (payload) => {
    try {
      await axios.put(`${baseURL}/update-manufacturing-status`, payload);
      Swal.fire("Success", "Status updated successfully.", "success");
      fetchData();
      return true;
    } catch (e) {
      console.error(e);
      Swal.fire("Error", "Failed to update status.", "error");
      return false;
    }
  };

  const handleStatusChange = async (row, action) => {
    if (!canEdit) return;

    if (action === "Assign to Worker") {
      setAssignOrder(row);
      setAssignWorkerId(row.worker_id || "");
      setShowAssign(true);
    } else if (action === "Receive from Worker") {
      const r = await Swal.fire({
        title: "Are you sure?",
        text: "Mark this order as received from worker?",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: "Yes, receive",
      });
      if (r.isConfirmed) {
        updateStatus({
          order_number: row.order_number,
          manufacturing_status: "Receive from Worker",
        });
      }
    }
  };

  const submitAssign = async () => {
    if (!assignWorkerId) {
      Swal.fire("Warning", "Please select a worker.", "warning");
      return;
    }
    const worker = workers.find(
      (w) => String(w.account_id) === String(assignWorkerId)
    );
    const ok = await updateStatus({
      order_number: assignOrder.order_number,
      manufacturing_status: "Assign to Worker",
      worker_id: Number(assignWorkerId),
      worker_name: worker?.account_name || "",
      worker_mobile: worker?.mobile || null,
    });
    if (ok) setShowAssign(false);
  };

  /* ------------------------------ actions ------------------------------ */
  const handleViewDetails = async (order_number) => {
    try {
      const res = await axios.get(`${baseURL}/get-order-details/${order_number}`);
      setOrderDetails({
        ...res.data,
        repeatedData: res.data.repeatedData.filter(
          (i) => i.transaction_status === "Manufacturing"
        ),
      });
      setShowModal(true);
    } catch (e) {
      console.error("Error fetching details:", e);
    }
  };

  const handlePrint = async (row) => {
    try {
      const res = await axios.get(`${baseURL}/get-order-details/${row.order_number}`);
      const items = res.data.repeatedData.filter(
        (i) => i.transaction_status === "Manufacturing"
      );
      const details = {
        ...row,
        ...res.data.uniqueData,
        manufacturing_status: row.manufacturing_status,
        worker_name: row.worker_name,
      };
      const blob = await pdf(
        <ManufacturingInvoice details={details} items={items} />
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
      const res = await axios.get(`${baseURL}/get-order-details/${row.order_number}`);
      const oldRes = await axios.get(`${baseURL}/get/olditems/${row.order_number}`);
      const today = new Date().toISOString().split("T")[0];

      const details = res.data.repeatedData.map((i) => ({
        ...i,
        date: today,
        order_number: row.order_number,
      }));
      const oldItems = oldRes.data.map((i) => ({
        ...i,
        date: today,
        order_number: row.order_number,
      }));

      localStorage.setItem("orderDetails", JSON.stringify(details));
      localStorage.setItem("oldTableData", JSON.stringify(oldItems));

      navigate("/manufacturing", {
        state: {
          order_number: row.order_number,
          mobile: row.mobile,
          advance_amt: row.advance_amt,
          orderDetails: res.data,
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
      const res = await axios.delete(`${baseURL}/order-details/${order_number}`);
      Swal.fire("Deleted!", res.data.message, "success");
      setData((p) => p.filter((i) => i.order_number !== order_number));
    } catch (e) {
      console.error(e);
      Swal.fire("Error!", "Failed to delete. Please try again.", "error");
    }
  };

  const closeViewModal = () => {
    setShowModal(false);
    setOrderDetails(null);
  };

  const formatDate = (d) => {
    if (!d) return "";
    const x = new Date(d);
    return `${String(x.getDate()).padStart(2, "0")}-${String(
      x.getMonth() + 1
    ).padStart(2, "0")}-${x.getFullYear()}`;
  };

  /* ------------------------------ columns ------------------------------ */
  const columns = useMemo(() => {
    const cols = [
      { Header: "SI", Cell: ({ row }) => row.index + 1 },
      { Header: "Date", accessor: "date", Cell: ({ value }) => formatDate(value) },
      { Header: "Mobile", accessor: "mobile" },
      { Header: "Account", accessor: "account_name" },
      { Header: "Manufacturing No.", accessor: "order_number" },
      { Header: "Total Amt", accessor: "net_amount", Cell: ({ value }) => value || 0 },
      { Header: "Old Amt", accessor: "old_exchange_amt", Cell: ({ value }) => value || 0 },
      { Header: "Scheme Amt", accessor: "scheme_amt", Cell: ({ value }) => value || 0 },
      { Header: "SaleReturn Amt", accessor: "sale_return_amt", Cell: ({ value }) => value || 0 },
      { Header: "Advance Amt", accessor: "advance_amt", Cell: ({ value }) => value || 0 },
      { Header: "Net Amt", accessor: "net_bill_amount", Cell: ({ value }) => value || 0 },
      { Header: "Worker", accessor: "worker_name", Cell: ({ value }) => value || "-" },
      {
        Header: "Status",
        accessor: "manufacturing_status",
        Cell: ({ value }) => value || "Pending",
      },
    ];

    // Update Status dropdown (needs update permission)
    if (canEdit) {
      cols.push({
        Header: "Update Status",
        accessor: "update_status",
        Cell: ({ row }) => {
          const status = row.original.manufacturing_status || "Pending";
          return (
            <select
              className="form-select custom-select"
              defaultValue=""
              disabled={status === "Receive from Worker"}
              onChange={(e) => {
                handleStatusChange(row.original, e.target.value);
                e.target.value = "";
              }}
            >
              <option value="" disabled>
                Select Status
              </option>
              <option
                value="Assign to Worker"
                disabled={
                  status === "Assign to Worker" || status === "Receive from Worker"
                }
              >
                Assign to Worker
              </option>
              <option
                value="Receive from Worker"
                disabled={status === "Pending" || status === "Receive from Worker"}
              >
                Receive from Worker
              </option>
            </select>
          );
        },
      });
    }

    if (canView || canEdit || canDelete) {
      cols.push({
        Header: "Actions",
        accessor: "actions",
        Cell: ({ row }) => (
          <div>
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
            {canView && (
              <FaPrint
                style={{ cursor: "pointer", marginLeft: 10, color: "#555" }}
                title="Download PDF"
                onClick={() => handlePrint(row.original)}
              />
            )}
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView, canEdit, canDelete, workers]);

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
            data={[...data].reverse()}
            initialSearchValue={initialSearchValue}
          />
        )}
      </div>

      {/* Assign to Worker modal */}
      <Modal show={showAssign} onHide={() => setShowAssign(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Assign to Worker</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>
                  <b>Worker</b>
                </Form.Label>
                <Form.Select
                  value={assignWorkerId}
                  onChange={(e) => setAssignWorkerId(e.target.value)}
                >
                  <option value="">Select Worker</option>
                  {workers.map((w) => (
                    <option key={w.account_id} value={w.account_id}>
                      {w.account_name}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>
                  <b>Worker Mobile</b>
                </Form.Label>
                <Form.Select
                  value={assignWorkerId}
                  onChange={(e) => setAssignWorkerId(e.target.value)}
                >
                  <option value="">Select Mobile</option>
                  {workers
                    .filter((w) => w.mobile)
                    .map((w) => (
                      <option key={w.account_id} value={w.account_id}>
                        {w.mobile}
                      </option>
                    ))}
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowAssign(false)}>
            Close
          </Button>
          <Button
            style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
            onClick={submitAssign}
          >
            Submit
          </Button>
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
                  <tr>
                    <td>Mobile</td>
                    <td>{orderDetails.uniqueData.mobile}</td>
                  </tr>
                  <tr>
                    <td>Account Name</td>
                    <td>{orderDetails.uniqueData.account_name}</td>
                  </tr>
                  <tr>
                    <td>Email</td>
                    <td>{orderDetails.uniqueData.email}</td>
                  </tr>
                  <tr>
                    <td>Address</td>
                    <td>{orderDetails.uniqueData.address1}</td>
                  </tr>
                  <tr>
                    <td>Manufacturing No.</td>
                    <td>{orderDetails.uniqueData.order_number}</td>
                  </tr>
                  <tr>
                    <td>Total Amount</td>
                    <td>{orderDetails.uniqueData.net_amount}</td>
                  </tr>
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
                    {orderDetails.repeatedData.map((p, i) => (
                      <tr key={i}>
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