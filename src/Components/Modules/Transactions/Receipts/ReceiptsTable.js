import React, { useState, useEffect, useMemo, useContext } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaEdit, FaTrash } from "react-icons/fa";
import { Button, Row, Col } from "react-bootstrap";
import "./ReceiptsTable.css";
import { AuthContext } from "../../../Pages/Login/Context";
import baseURL from "../../../../Url/NodeBaseURL";
import usePermission from "../../../../Components/hooks/usePermissions";

const ReceiptsTable = () => {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const { authToken, userId, userName, role } = useContext(AuthContext);

  // Role-based permissions for Receipts module
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("receipts");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(`${baseURL}/get/payments`);
        const result = await response.json();

        if (result?.payments) {
          const filteredPayments = result.payments.filter(
            (payment) =>
              payment.transaction_type === "Receipt" ||
              payment.transaction_type === "Advance Receipt"
          );
          setData(filteredPayments);
        }
      } catch (error) {
        console.error("Error fetching payments:", error);
      }
    };

    fetchData();
  }, []);

  const handleDelete = async (id) => {
    if (!canDelete) return; // Double protection
    if (!window.confirm("Are you sure you want to delete this Receipt?")) return;

    try {
      const response = await fetch(`${baseURL}/delete/receipt/${id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        alert("Receipt deleted successfully");
        setData((prevData) => prevData.filter((payment) => payment.id !== id));
      } else {
        const result = await response.json();
        console.error(
          "Error deleting Receipt:",
          result.message || "Unknown error"
        );
        alert(result.message || "Failed to delete Receipt. Please try again.");
      }
    } catch (error) {
      console.error("Error deleting Receipt:", error);
      alert("An error occurred while deleting the Receipt. Please try again.");
    }
  };

  const handleEdit = (id, invoiceNumber) => {
    if (!canEdit) return; // Double protection
    if (invoiceNumber && invoiceNumber.startsWith("INV")) {
      navigate(`/receipts/${id}`);
    } else {
      navigate(`/orderreceipts/${id}`);
    }
  };

  const handleCreate = () => navigate("/receipts");

  const columns = useMemo(() => {
    const baseColumns = [
      {
        Header: "S No.",
        Cell: ({ row }) => row.index + 1,
      },
      {
        Header: "Date",
        accessor: "date",
        Cell: ({ value }) => new Date(value).toLocaleDateString("en-IN"),
      },
      {
        Header: "Transaction Type",
        accessor: "transaction_type",
      },
      {
        Header: "Mode",
        accessor: "mode",
      },
      {
        Header: "Receipt No",
        accessor: "receipt_no",
      },
      {
        Header: "Invoice No",
        accessor: "invoice_number",
      },
      {
        Header: "Account Name",
        accessor: "account_name",
      },
      {
        Header: "Reference Number",
        accessor: "cheque_number",
        Cell: ({ value }) => (value ? value : "N/A"),
      },
      {
        Header: "Total Amt",
        accessor: "total_amt",
      },
      {
        Header: "Paid Amt",
        accessor: "discount_amt",
      },
      {
        Header: "Bal Amt",
        accessor: "cash_amt",
      },
      {
        Header: "Remarks",
        accessor: "remarks",
      },
      {
        Header: "Receipt",
        Cell: ({ row }) => (
          <a
            href={`${baseURL}/invoices/${row.original.receipt_no}.pdf`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ textDecoration: "none" }}
          >
            📝 View
          </a>
        ),
      },
    ];

    // Actions column: only show if edit or delete is allowed
    if (canEdit || canDelete) {
      baseColumns.push({
        Header: "Actions",
        accessor: "actions",
        Cell: ({ row }) => (
          <div>
            {canEdit && (
              <FaEdit
                style={{
                  color: "blue",
                  cursor: "pointer",
                  marginRight: "10px",
                }}
                title="Edit"
                onClick={() =>
                  handleEdit(row.original.id, row.original.invoice_number)
                }
              />
            )}
            {canDelete && (
              <FaTrash
                style={{ color: "red", cursor: "pointer" }}
                title="Delete"
                onClick={() => handleDelete(row.original.id)}
              />
            )}
          </div>
        ),
      });
    }

    return baseColumns;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canEdit, canDelete]);

  // Permission gates
  if (permissionLoading) {
    return <div style={{ padding: 20 }}>Loading permissions…</div>;
  }

  if (!canView) {
    return (
      <div className="main-container">
        <div className="receipt-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Receipts.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="main-container">
      <div className="receipt-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Receipts</h3>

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
      </div>
    </div>
  );
};

export default ReceiptsTable;