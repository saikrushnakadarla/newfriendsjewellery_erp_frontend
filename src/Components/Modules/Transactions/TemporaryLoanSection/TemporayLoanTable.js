import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEye, FaTrash, FaCheckCircle } from "react-icons/fa";
import { Button, Row, Col, Modal, Table } from "react-bootstrap";
import axios from "axios";
import Swal from "sweetalert2";
import baseURL from "../../../../Url/NodeBaseURL";
import usePermission from "../../../../Components/hooks/usePermissions";

const todayStr = () => new Date().toISOString().split("T")[0];

const formatDate = (d) => {
  if (!d) return "";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return d;
  return `${String(date.getDate()).padStart(2, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${date.getFullYear()}`;
};

// "Returned" is kept so older records still display correctly
const isReceived = (s) => s === "Received" || s === "Returned";

const StatusBadge = ({ status, returnDate }) => {
  const received = isReceived(status);
  const overdue = status === "On Loan" && returnDate && returnDate < todayStr();
  const color = received ? "#28a745" : overdue ? "#dc3545" : "#e0a800";
  return (
    <span
      style={{
        backgroundColor: color,
        color: "#fff",
        padding: "2px 8px",
        borderRadius: 10,
        fontSize: "0.75rem",
        whiteSpace: "nowrap",
      }}
    >
      {received ? "Received" : overdue ? "On Loan (Overdue)" : status}
    </span>
  );
};

const TemporaryLoanTable = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const initialSearchValue = location.state?.mobile || "";

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [details, setDetails] = useState(null);
  const [saving, setSaving] = useState(false);

  const { canView, canCreate, canEdit, canDelete, loading: permissionLoading } =
    usePermission("temporary_loan");

  const fetchList = useCallback(async () => {
    try {
      const res = await axios.get(`${baseURL}/get-loan-list`);
      setData(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error(error.response?.data || error.message);
      Swal.fire("Error", "Unable to fetch loan list. Please refresh the page.", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleViewDetails = async (loan_number) => {
    try {
      const res = await axios.get(
        `${baseURL}/get-loan-details/${encodeURIComponent(loan_number)}`
      );
      setDetails(res.data);
      setShowModal(true);
    } catch (error) {
      console.error(error.response?.data || error.message);
      Swal.fire("Error", "Unable to fetch loan details.", "error");
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setDetails(null);
  };

  // Accept & Received: loan -> Received, opening_tags_entry -> Available
  const handleReceive = async (loan_number) => {
    if (!canEdit || saving) return;

    const result = await Swal.fire({
      title: "Accept & Received?",
      text: "The loan will be marked as Received and the ornament(s) will go back to Available stock.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#28a745",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, received",
    });
    if (!result.isConfirmed) return;

    try {
      setSaving(true);
      await axios.put(`${baseURL}/return-loan/${encodeURIComponent(loan_number)}`);
      handleCloseModal();
      await fetchList(); // table now shows "Received"
      Swal.fire("Received", "Status updated and stock is Available again.", "success");
    } catch (error) {
      Swal.fire(
        "Error",
        error.response?.data?.message || "Unable to update status.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row) => {
    if (!canDelete) return;
    const result = await Swal.fire({
      title: "Are you sure?",
      text:
        row.status === "On Loan"
          ? `Delete ${row.loan_number}? The ornament(s) will return to Available stock.`
          : `Delete ${row.loan_number}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, delete it!",
    });
    if (!result.isConfirmed) return;

    try {
      await axios.delete(`${baseURL}/temporary-loan/${encodeURIComponent(row.loan_number)}`);
      Swal.fire("Deleted!", "Temporary loan deleted successfully.", "success");
      await fetchList();
    } catch (error) {
      Swal.fire("Error", error.response?.data?.message || "Failed to delete.", "error");
      await fetchList();
    }
  };

  const columns = useMemo(() => {
    const cols = [
      { Header: "SI", Cell: ({ row }) => row.index + 1 },
      { Header: "Loan No.", accessor: "loan_number" },
      { Header: "Date", accessor: "date", Cell: ({ value }) => formatDate(value) },
      { Header: "Return Date", accessor: "return_date", Cell: ({ value }) => formatDate(value) },
      { Header: "Customer", accessor: "account_name" },
      { Header: "Mobile", accessor: "mobile" },
    //   { Header: "Worker", accessor: "worker_name", Cell: ({ value }) => value || "-" },
    //   { Header: "Worker Phone", accessor: "worker_mobile", Cell: ({ value }) => value || "-" },
      { Header: "Occasion", accessor: "occasion", Cell: ({ value }) => value || "-" },
      { Header: "Items", accessor: "item_count" },
      {
        Header: "Total Price",
        accessor: "total_price",
        Cell: ({ value }) => Number(value || 0).toFixed(2),
      },
      {
        Header: "Status",
        accessor: "status",
        Cell: ({ row }) => (
          <StatusBadge status={row.original.status} returnDate={row.original.return_date} />
        ),
      },
      {
        Header: "Received On",
        accessor: "returned_on",
        Cell: ({ value }) => formatDate(value) || "-",
      },
    ];

    if (canView || canDelete || canEdit) {
      cols.push({
        Header: "Actions",
        accessor: "actions",
        Cell: ({ row }) => {
          const r = row.original;
          return (
            <div className="d-flex align-items-center">
              {canEdit && r.status === "On Loan" && (
                <Button
                  size="sm"
                  style={{
                    backgroundColor: "#28a745",
                    borderColor: "#28a745",
                    fontSize: "0.72rem",
                    padding: "1px 8px",
                    whiteSpace: "nowrap",
                  }}
                  onClick={() => handleViewDetails(r.loan_number)} // opens modal with all details
                >
                  <FaCheckCircle style={{ marginRight: 4 }} />
                  Accept &amp; Receive
                </Button>
              )}
              {canView && (
                <FaEye
                  style={{ cursor: "pointer", marginLeft: 10, color: "green" }}
                  title="View"
                  onClick={() => handleViewDetails(r.loan_number)}
                />
              )}
              {canDelete && (
                <FaTrash
                  style={{ cursor: "pointer", marginLeft: 10, color: "red" }}
                  title="Delete"
                  onClick={() => handleDelete(r)}
                />
              )}
            </div>
          );
        },
      });
    }
    return cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView, canEdit, canDelete]);

  if (permissionLoading) return <div style={{ padding: 20 }}>Loading permissions…</div>;

  if (!canView && !canEdit) {
    return (
      <div className="main-container">
        <div className="payments-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Temporary Loan.</p>
        </div>
      </div>
    );
  }

  const head = details?.uniqueData;
  const isPending = head?.status === "On Loan";

  return (
    <div className="main-container">
      <div className="payments-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Temporary Loan</h3>
            {canCreate && (
              <Button
                className="create_but"
                onClick={() => navigate("/temporaryloan")}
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

      <Modal show={showModal} onHide={handleCloseModal} size="xl" className="m-auto">
        <Modal.Header closeButton>
          <Modal.Title>Temporary Loan Details</Modal.Title>
        </Modal.Header>

        <Modal.Body style={{ fontSize: "13px" }}>
          {details && head && (
            <>
              <h5>Customer &amp; Loan Info</h5>
              <Table bordered>
                <tbody>
                  <tr>
                    <td>Loan Number</td>
                    <td>{head.loan_number}</td>
                    <td>Status</td>
                    <td>
                      <StatusBadge status={head.status} returnDate={head.return_date} />
                    </td>
                  </tr>
                  <tr>
                    <td>Date</td>
                    <td>{formatDate(head.date)}</td>
                    <td>Return Date</td>
                    <td>{formatDate(head.return_date)}</td>
                  </tr>
                  <tr>
                    <td>Customer</td>
                    <td>{head.account_name || "-"}</td>
                    <td>Mobile</td>
                    <td>{head.mobile || "-"}</td>
                  </tr>
                  <tr>
                    <td>Email</td>
                    <td>{head.email || "-"}</td>
                    <td>Address</td>
                    <td>{head.address1 || "-"}</td>
                  </tr>
                  <tr>
                    <td>City</td>
                    <td>{head.city || "-"}</td>
                    <td>State / Pincode</td>
                    <td>
                      {[head.state, head.pincode].filter(Boolean).join(" / ") || "-"}
                    </td>
                  </tr>
                  <tr>
                    <td>Worker</td>
                    <td>{head.worker_name || "-"}</td>
                    <td>Worker Phone</td>
                    <td>{head.worker_mobile || "-"}</td>
                  </tr>
                  <tr>
                    <td>Occasion</td>
                    <td>{head.occasion || "-"}</td>
                    <td>Remarks</td>
                    <td>{head.remarks || "-"}</td>
                  </tr>
                  <tr>
                    <td>Received On</td>
                    <td>{formatDate(head.returned_on) || "-"}</td>
                    <td>Total Price</td>
                    <td>{Number(head.total_price || 0).toFixed(2)}</td>
                  </tr>
                </tbody>
              </Table>

              <h5>Ornaments</h5>
              <div className="table-responsive">
                <Table bordered style={{ whiteSpace: "nowrap" }}>
                  <thead>
                    <tr>
                      <th>Bar Code</th>
                      <th>Category</th>
                      <th>Product Name</th>
                      <th>Metal Type</th>
                      <th>Design</th>
                      <th>Purity</th>
                      <th>Gross Wt</th>
                      <th>Stone Wt</th>
                      <th>Total Wt</th>
                      <th>Size</th>
                      <th>MC</th>
                      <th>Tax Amt</th>
                      <th>Total Price</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {details.repeatedData.map((p) => (
                      <tr key={p.id}>
                        <td>{p.code}</td>
                        <td>{p.category || "-"}</td>
                        <td>{p.product_name || "-"}</td>
                        <td>{p.metal_type || "-"}</td>
                        <td>{p.design_name || "-"}</td>
                        <td>{p.purity || "-"}</td>
                        <td>{p.gross_weight}</td>
                        <td>{p.stone_weight}</td>
                        <td>{p.total_weight_av}</td>
                        <td>{p.size || "-"}</td>
                        <td>{p.making_charges}</td>
                        <td>{p.tax_amt}</td>
                        <td>{p.total_price}</td>
                        <td>{isReceived(p.status) ? "Received" : p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </>
          )}
        </Modal.Body>

        <Modal.Footer>
          {isPending && canEdit && (
            <Button
              disabled={saving}
              style={{ backgroundColor: "#28a745", borderColor: "#28a745" }}
              onClick={() => handleReceive(head.loan_number)}
            >
              <FaCheckCircle style={{ marginRight: 6 }} />
              {saving ? "Saving..." : "Accept & Received"}
            </Button>
          )}
          <Button variant="secondary" onClick={handleCloseModal}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default TemporaryLoanTable;