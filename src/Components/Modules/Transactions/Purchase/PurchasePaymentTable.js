import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "../../../Pages/InputField/TableLayout";
import { FaTrash, FaEdit } from "react-icons/fa";
import { Button, Row, Col } from "react-bootstrap";
import "../Payments/PaymentsTable.css";
import baseURL from "../../../../Url/NodeBaseURL";
import usePermission from "../../../../Components/hooks/usePermissions";

const PurchasesPaymentsTable = () => {
  const navigate = useNavigate();
  const [data, setData] = useState([]);

  // Role-based permissions for Payments module
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("payments");

  // Fetch payments data from API
  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(`${baseURL}/purchase-payments`);
        const result = await response.json();
        setData(result);
      } catch (error) {
        console.error("Error fetching payments:", error);
      }
    };
    fetchData();
  }, []);

  const handleCreate = () => navigate("/purchase-payment");

  // Define table columns
  const columns = useMemo(() => {
    const baseColumns = [
      {
        Header: "Sr. No.",
        Cell: ({ row }) => row.index + 1,
      },
      {
        Header: "Date",
        accessor: "date",
        Cell: ({ value }) => new Date(value).toLocaleDateString("en-IN"),
      },
      {
        Header: "Mode",
        accessor: "mode",
      },
      {
        Header: "Payment No",
        accessor: "payment_no",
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
        Header: "Total Wt / Amt",
        accessor: (row) => ` ${row.total_wt} / ${row.total_amt}`,
      },
      {
        Header: "Paid Wt / Amt",
        accessor: (row) => ` ${row.paid_wt} / ${row.paid_amt}`,
      },
      {
        Header: "Bal Wt / Amt",
        accessor: (row) => ` ${row.bal_wt} / ${row.bal_amt}`,
      },
      {
        Header: "Paid By",
        accessor: "paid_by",
      },
    ];

    // Actions column is currently commented out in your UI, but if you uncomment it,
    // it will automatically respect the permissions below.
    if (canEdit || canDelete) {
      baseColumns.push({
        Header: "Actions",
        accessor: "actions",
        Cell: ({ row }) => (
          <div>
            {canEdit && (
              <FaEdit
                style={{
                  cursor: "pointer",
                  marginLeft: "10px",
                  color: "blue",
                }}
                title="Edit"
                // onClick={() => handleEdit(row.original.id)}
              />
            )}
            {canDelete && (
              <FaTrash
                style={{
                  cursor: "pointer",
                  marginLeft: "10px",
                  color: "red",
                }}
                title="Delete"
                // onClick={() => handleDelete(row.original.id)}
              />
            )}
          </div>
        ),
      });
    }

    return baseColumns;
  }, [canEdit, canDelete]);

  // Permission gates
  if (permissionLoading) {
    return <div style={{ padding: 20 }}>Loading permissions…</div>;
  }

  if (!canView) {
    return (
      <div className="main-container">
        <div className="payments-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Payments.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="main-container">
      <div className="payments-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Payments</h3>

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

export default PurchasesPaymentsTable;