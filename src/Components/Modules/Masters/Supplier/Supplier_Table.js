import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEdit, FaTrash, FaEye } from "react-icons/fa";
import { Button, Modal, Row, Col } from "react-bootstrap";
import "./Supplier_Table.css";
import baseURL from "../../../../Url/NodeBaseURL";
import usePermission from "../../../../Components/hooks/usePermissions";

// Utility function to format date to dd/mm/yyyy
const formatDate = (date) => {
  if (!date) return "";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0"); // Month is 0-based
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

const SupplierTable = () => {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalData, setModalData] = useState(null);

  // Role-based permissions for supplier module
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("supplier_master");

  // Fetch data and filter where account_group = "SUPPLIERS"
  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(`${baseURL}/get/account-details`);
        if (!response.ok) throw new Error("Failed to fetch data");

        const result = await response.json();
        const suppliers = result
          .filter((item) => item.account_group === "SUPPLIERS")
          .map((item) => ({
            ...item,
            birthday: formatDate(item.birthday),
            anniversary: formatDate(item.anniversary),
          }));

        setData(suppliers);
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this supplier?")) return;

    try {
      const response = await fetch(`${baseURL}/delete/account-details/${id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        alert("Supplier deleted successfully!");
        setData((prev) => prev.filter((supplier) => supplier.account_id !== id));
      } else {
        alert("Failed to delete supplier.");
      }
    } catch (error) {
      console.error("Error:", error);
      alert("An error occurred while deleting.");
    }
  };

  const handleEdit = (id) => navigate(`/suppliermaster/${id}`);
  const handleView = (supplier) => {
    setModalData(supplier);
    setShowModal(true);
  };
  const handleCreate = () => navigate("/suppliermaster");

  const columns = useMemo(() => {
    const baseColumns = [
      {
        Header: "Sr. No.",
        Cell: ({ row }) => row.index + 1,
      },
      {
        Header: "Trade Name",
        accessor: "account_name",
      },
      {
        Header: "Print Name",
        accessor: "print_name",
      },
      {
        Header: "Date",
        accessor: "created_at",
        Cell: ({ value }) => formatDate(value),
      },
      {
        Header: "Mobile",
        accessor: "mobile",
      },
      {
        Header: "Email",
        accessor: "email",
      },
    ];

    // Actions column: only add if at least one action is allowed
    if (canView || canEdit || canDelete) {
      baseColumns.push({
        Header: "Action",
        Cell: ({ row }) => (
          <div>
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
        <div className="customers-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Supplier Master.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="main-container">
      <div className="customers-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Suppliers</h3>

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

        {loading ? (
          <div>Loading...</div>
        ) : (
          <DataTable columns={columns} data={[...data].reverse()} />
        )}

        <Modal show={showModal} onHide={() => setShowModal(false)} size="lg">
          <Modal.Header closeButton>
            <Modal.Title>Supplier Details</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {modalData && (
              <div className="modal-content-grid">
                <Row>
                  <Col md={6}><strong>Trade Name:</strong> {modalData.account_name}</Col>
                  <Col md={6}><strong>Print Name:</strong> {modalData.print_name}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Date:</strong> {formatDate(modalData.created_at)}</Col>
                  <Col md={6}><strong>Account Group:</strong> {modalData.account_group}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Pincode:</strong> {modalData.pincode}</Col>
                  <Col md={6}><strong>State:</strong> {modalData.state}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>State Code:</strong> {modalData.state_code}</Col>
                  <Col md={6}><strong>Phone:</strong> {modalData.phone}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Mobile:</strong> {modalData.mobile}</Col>
                  <Col md={6}><strong>Email:</strong> {modalData.email}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Birthday:</strong> {modalData.birthday}</Col>
                  <Col md={6}><strong>Anniversary:</strong> {modalData.anniversary}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>Bank Account No:</strong> {modalData.bank_account_no}</Col>
                  <Col md={6}><strong>Bank Name:</strong> {modalData.bank_name}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>IFSC Code:</strong> {modalData.ifsc_code}</Col>
                  <Col md={6}><strong>Branch:</strong> {modalData.branch}</Col>
                </Row>
                <Row>
                  <Col md={6}><strong>GSTIN:</strong> {modalData.gst_in}</Col>
                  <Col md={6}><strong>Aadhar Card:</strong> {modalData.aadhar_card}</Col>
                </Row>
                <Row>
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

export default SupplierTable;