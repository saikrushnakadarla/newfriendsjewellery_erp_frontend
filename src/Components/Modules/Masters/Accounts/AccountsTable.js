import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEdit, FaTrash, FaEye } from "react-icons/fa";
import { Button, Row, Col, Modal } from "react-bootstrap";
import "./AccountsTable.css";
import baseURL from "../../../../Url/NodeBaseURL";
import usePermission from "../../../../Components/hooks/usePermissions";

const AccountsTable = () => {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalData, setModalData] = useState(null);

  // Role-based permissions for Accounts module
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("accounts");

  // Fetch accounts data
  const fetchAccounts = async () => {
    try {
      const response = await fetch(`${baseURL}/get/account-details`);
      if (!response.ok) throw new Error("Failed to fetch accounts data");
      const result = await response.json();
      setData(result);
    } catch (error) {
      console.error("Error fetching accounts data:", error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleEdit = (id) => navigate(`/accounts/${id}`);

  const handleDelete = async (id) => {
    if (!canDelete) return; // Double-check permission
    if (!window.confirm("Are you sure you want to delete this account?")) return;

    try {
      const response = await fetch(
        `${baseURL}/delete/account-details/${id}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Error deleting account: ${errorText}`);
      }
      alert("Account deleted successfully!");
      fetchAccounts();
    } catch (err) {
      console.error("Error deleting account:", err.message);
      alert(`Error: ${err.message}`);
    }
  };

  const formatDate = (date) => {
    if (!date) return "";
    const d = new Date(date);
    if (isNaN(d.getTime())) return "";
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const handleView = (rowData) => {
    setModalData(rowData);
    setShowModal(true);
  };

  const handleCreate = () => navigate("/accounts");

  const columns = useMemo(() => {
    const baseColumns = [
      { Header: "Sr. No.", Cell: ({ row }) => row.index + 1 },
      {
        Header: "Account Name",
        accessor: "account_name",
        Cell: ({ value }) => value || "N/A",
      },
      {
        Header: "Print Name",
        accessor: "print_name",
        Cell: ({ value }) => value || "N/A",
      },
      {
        Header: "Group",
        accessor: "account_group",
        Cell: ({ value }) => value || "N/A",
      },
      {
        Header: "Mobile",
        accessor: "mobile",
        Cell: ({ value }) => value || "N/A",
      },
      {
        Header: "Contact Person",
        accessor: "contact_person",
        Cell: ({ value }) => value || "N/A",
      },
      {
        Header: "Email",
        accessor: "email",
        Cell: ({ value }) => value || "N/A",
      },
    ];

    // Actions column: show if any action is allowed
    if (canView || canEdit || canDelete) {
      baseColumns.push({
        Header: "Action",
        Cell: ({ row }) => (
          <div className="d-flex align-items-center">
            {canView && (
              <FaEye
                style={{ cursor: "pointer", marginLeft: 10, color: "green" }}
                title="View"
                onClick={() => handleView(row.original)}
              />
            )}
            {canEdit && (
              <FaEdit
                style={{ cursor: "pointer", marginLeft: 10, color: "blue" }}
                title="Edit"
                onClick={() => handleEdit(row.original.account_id)}
              />
            )}
            {canDelete && (
              <FaTrash
                style={{ cursor: "pointer", marginLeft: 10, color: "red" }}
                title="Delete"
                onClick={() => handleDelete(row.original.account_id)}
              />
            )}
          </div>
        ),
      });
    }

    return baseColumns;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView, canEdit, canDelete]);

  // Permission gates
  if (permissionLoading) {
    return <div style={{ padding: 20 }}>Loading permissions…</div>;
  }

  if (!canView) {
    return (
      <div className="main-container">
        <div className="accounts-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Accounts.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="main-container">
      <div className="accounts-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Accounts</h3>
            {canCreate && (
              <Button
                className="create_but"
                onClick={handleCreate}
                style={{ backgroundColor: "#a36e29", borderColor: "#a36e29" }}
              >
                + Create
              </Button>
            )}
          </Col>
        </Row>

        <DataTable columns={columns} data={[...data].reverse()} />

        {/* Modal for viewing full data */}
        <Modal show={showModal} onHide={() => setShowModal(false)} size="lg">
          <Modal.Header closeButton>
            <Modal.Title>Account Details</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {modalData && (
              <div className="modal-content-grid">
                <Row>
                  <Col md={6}><strong>Trade Name:</strong> {modalData.account_name}</Col>
                  <Col md={6}><strong>Print Name:</strong> {modalData.print_name}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Account Group:</strong> {modalData.account_group}</Col>
                  <Col md={6}><strong>Pincode:</strong> {modalData.pincode}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>State:</strong> {modalData.state}</Col>
                  <Col md={6}><strong>State Code:</strong> {modalData.state_code}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Phone:</strong> {modalData.phone}</Col>
                  <Col md={6}><strong>Mobile:</strong> {modalData.mobile}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Email:</strong> {modalData.email}</Col>
                  <Col md={6}><strong>Birthday:</strong> {formatDate(modalData.birthday)}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Anniversary:</strong> {formatDate(modalData.anniversary)}</Col>
                  <Col md={6}><strong>Bank Account No:</strong> {modalData.bank_account_no}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Bank Name:</strong> {modalData.bank_name}</Col>
                  <Col md={6}><strong>IFSC Code:</strong> {modalData.ifsc_code}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Branch:</strong> {modalData.branch}</Col>
                  <Col md={6}><strong>GSTIN:</strong> {modalData.gst_in}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Aadhar Card:</strong> {modalData.aadhar_card}</Col>
                  <Col md={6}><strong>PAN Card:</strong> {modalData.pan_card}</Col>
                </Row>
              </div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              Close
            </Button>
          </Modal.Footer>
        </Modal>
      </div>
    </div>
  );
};

export default AccountsTable;