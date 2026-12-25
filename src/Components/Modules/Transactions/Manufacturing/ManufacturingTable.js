import React, { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEye, FaTrash, FaEdit } from "react-icons/fa";
import { Button, Row, Col, Modal, Table } from "react-bootstrap";
import axios from "axios";
import baseURL from "../../../../Url/NodeBaseURL";
import Swal from "sweetalert2";
import usePermission from "../../../../Components/hooks/usePermissions";
import ReceiveFromWorkshop from "./ReceiveFromWorkshop";
import ManufacturingTagEntry from "./ManufacturingTagEntry";

// Must match the id in Role Permissions page, backend MODULES list and Navbar.
const PERMISSION_MODULE = "manufacture";

// Statuses after which stock can no longer be received
const LOCKED_STATUSES = ["Completed", "Delivered", "Cancelled"];
const RECEIVE_ACTION = "Receive from Workshop";
const TAG_ACTION = "Tag Entry";

const formatDate = (d) => {
  if (!d) return "";
  const x = new Date(d);
  if (isNaN(x.getTime())) return d;
  return `${String(x.getDate()).padStart(2, "0")}-${String(
    x.getMonth() + 1
  ).padStart(2, "0")}-${x.getFullYear()}`;
};

const ManufacturingTable = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [orderDetails, setOrderDetails] = useState(null);
  const [receiveRow, setReceiveRow] = useState(null);
  const [tagRow, setTagRow] = useState(null);

  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission(PERMISSION_MODULE);

  const initialSearchValue = location.state?.mobile || "";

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

  const handleActionChange = (row, action) => {
    if (!canEdit) return;
    if (action === RECEIVE_ACTION) setReceiveRow(row);
    if (action === TAG_ACTION) setTagRow(row);
  };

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
      const res = await axios.delete(`${baseURL}/manufacturing-details/${order_number}`);
      Swal.fire("Deleted!", res.data?.message || "Record deleted.", "success");
      setData((p) => p.filter((i) => i.order_number !== order_number));
    } catch (e) {
      console.error(e);
      Swal.fire("Error", e.response?.data?.message || "Failed to delete.", "error");
    }
  };

  const closeViewModal = () => {
    setShowModal(false);
    setOrderDetails(null);
  };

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
                  handleActionChange(row.original, e.target.value);
                  e.target.value = "";
                }}
                defaultValue=""
                disabled={status === "Cancelled"}
              >
                <option value="" disabled>
                  Select Status
                </option>
                <option value={RECEIVE_ACTION} disabled={LOCKED_STATUSES.includes(status)}>
                  {RECEIVE_ACTION}
                </option>
                <option value={TAG_ACTION}>{TAG_ACTION}</option>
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
  }, [data, canView, canEdit, canDelete, canCreate]);

  const tableData = useMemo(() => [...data].reverse(), [data]);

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

      {receiveRow && (
        <ReceiveFromWorkshop
          row={receiveRow}
          canEdit={canEdit}
          onClose={() => setReceiveRow(null)}
          onSaved={fetchData}
        />
      )}

      {tagRow && <ManufacturingTagEntry row={tagRow} onClose={() => setTagRow(null)} />}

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
                      <th>Receiving Wt</th>
                      <th>Return Wt</th>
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
                        <td>{p.receiving_item_wt ?? "-"}</td>
                        <td>{p.receiving_return_wt ?? "-"}</td>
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