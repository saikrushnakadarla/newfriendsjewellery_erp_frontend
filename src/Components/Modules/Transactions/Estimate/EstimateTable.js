import React, { useEffect, useState, useMemo } from "react";
import { FaEdit, FaTrash, FaEye } from "react-icons/fa";
import { Button, Row, Col, Modal, Table } from "react-bootstrap";
import DataTable from "../../../Pages/InputField/TableLayout";
import baseURL from "../../../../Url/NodeBaseURL";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import usePermission from "../../../../Components/hooks/usePermissions";

const EstimateTable = () => {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [repairDetails, setRepairDetails] = useState(null);
  const [showModal, setShowModal] = useState(false);

  // Role-based permissions for Estimate module
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    loading: permissionLoading,
  } = usePermission("estimate");

  const fetchData = async () => {
    try {
      const response = await axios.get(`${baseURL}/get-unique-estimates`);
      setData(response.data);
    } catch (error) {
      console.error("Error fetching estimate details:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const formatDate = (date) => {
    if (!date) return "";
    const d = new Date(date);
    if (isNaN(d.getTime())) return "";
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const handleEdit = async (estimate_number, mobile) => {
    if (!canEdit) return; // Block edit if denied

    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you want to edit this record?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, go ahead!",
      cancelButtonText: "No, cancel",
    });

    if (result.isConfirmed) {
      try {
        const response = await axios.get(
          `${baseURL}/get-estimates/${estimate_number}`
        );
        const details = response.data;

        if (!details || !details.repeatedData) {
          Swal.fire(
            "Error",
            "No estimate details found for the provided estimate number.",
            "error"
          );
          return;
        }

        const existingDetails =
          JSON.parse(localStorage.getItem("estimateDetails")) || [];
        const today = new Date().toISOString().split("T")[0];

        const formattedDetails = details.repeatedData.map((item) => ({
          ...item,
          date: today,
          estimate_number,
        }));

        const updatedDetails = [...existingDetails, ...formattedDetails];
        localStorage.setItem(
          "estimateDetails",
          JSON.stringify(updatedDetails)
        );

        if (
          updatedDetails.length > 0 &&
          updatedDetails[0].disscount_percentage
        ) {
          localStorage.setItem(
            "estimateDiscount",
            updatedDetails[0].disscount_percentage
          );
        }

        navigate("/estimates", {
          state: {
            estimate_number,
            mobile,
            entries: details,
          },
        });
      } catch (error) {
        console.error("Error fetching estimate details:", error);
        Swal.fire(
          "Error",
          "Unable to fetch estimate details. Please try again.",
          "error"
        );
      }
    } else {
      Swal.fire("Cancelled", "Edit operation was cancelled.", "info");
    }
  };

  const handleDelete = async (estimateNumber) => {
    if (!canDelete) return; // Block delete if denied

    Swal.fire({
      title: "Are you sure?",
      text: `Do you really want to delete order ${estimateNumber}`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, delete it!",
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          const response = await fetch(
            `${baseURL}/delete/estimate/${estimateNumber}`,
            { method: "DELETE" }
          );

          if (!response.ok) throw new Error("Failed to delete estimate");

          fetchData();
          Swal.fire("Deleted!", "The estimate has been deleted.", "success");
        } catch (error) {
          console.error("Error deleting estimate:", error.message);
          Swal.fire("Error!", "Failed to delete the estimate.", "error");
        }
      }
    });
  };

  const handleViewDetails = async (estimate_number) => {
    try {
      const response = await axios.get(
        `${baseURL}/get-estimates/${estimate_number}`
      );
      setRepairDetails(response.data);
      setShowModal(true);
    } catch (error) {
      console.error("Error fetching estimate details:", error);
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setRepairDetails(null);
  };

  const handleCreate = () => navigate("/estimates");

  const columns = useMemo(() => {
    const baseColumns = [
      {
        Header: "Sr. No.",
        Cell: ({ row }) => row.index + 1,
      },
      {
        Header: "Date",
        accessor: "date",
        Cell: ({ value }) => {
          const date = new Date(value);
          return date.toLocaleDateString("en-GB");
        },
      },
      { Header: "Estimate Number", accessor: "estimate_number" },
      { Header: "Product Name", accessor: "sub_category" },
      { Header: "Total Amount", accessor: "net_amount" },
    ];

    // Actions column: show if any action is allowed
    if (canView || canEdit || canDelete) {
      baseColumns.push({
        Header: "Actions",
        accessor: "actions",
        Cell: ({ row }) => (
          <div style={{ display: "flex", gap: "10px" }}>
            {canView && (
              <FaEye
                style={{ cursor: "pointer", color: "green" }}
                title="View"
                onClick={() =>
                  handleViewDetails(row.original.estimate_number)
                }
              />
            )}
            {canEdit && (
              <FaEdit
                style={{ cursor: "pointer", marginLeft: 10, color: "blue" }}
                title="Edit"
                onClick={() =>
                  handleEdit(
                    row.original.estimate_number,
                    row.original.mobile
                  )
                }
              />
            )}
            {canDelete && (
              <FaTrash
                style={{ cursor: "pointer", color: "red" }}
                title="Delete"
                onClick={() =>
                  handleDelete(row.original.estimate_number)
                }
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
        <div className="sales-table-container text-center p-5">
          <h4>Access Denied</h4>
          <p>You do not have permission to view Estimates.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="main-container">
      <div className="sales-table-container">
        <Row className="mb-3">
          <Col className="d-flex justify-content-between align-items-center">
            <h3>Estimates</h3>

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
          <p>Loading...</p>
        ) : (
          <DataTable columns={columns} data={[...data].reverse()} />
        )}
      </div>

      <Modal
        show={showModal}
        onHide={handleCloseModal}
        size="xl"
        className="m-auto"
      >
        <Modal.Header closeButton>
          <Modal.Title>Estimate Details</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {repairDetails && (
            <>
              <Table bordered>
                <tbody>
                  <tr>
                    <td>Date</td>
                    <td>{formatDate(repairDetails.uniqueData.date)}</td>
                  </tr>
                  <tr>
                    <td>Invoice Number</td>
                    <td>{repairDetails.uniqueData.estimate_number}</td>
                  </tr>
                  <tr>
                    <td>Total Amount</td>
                    <td>{repairDetails.uniqueData.total_amount}</td>
                  </tr>
                </tbody>
              </Table>

              <h5>Products</h5>
              <div className="table-responsive">
                <Table bordered>
                  <thead style={{ whiteSpace: "nowrap" }}>
                    <tr>
                      <th>BarCode</th>
                      <th>Product Name</th>
                      <th>Metal Type</th>
                      <th>Purity</th>
                      <th>Gross Wt</th>
                      <th>Stone Wt</th>
                      <th>W.Wt</th>
                      <th>Total Wt</th>
                      <th>MC</th>
                      <th>Rate</th>
                      <th>Tax Amt</th>
                      <th>Total Price</th>
                    </tr>
                  </thead>
                  <tbody style={{ whiteSpace: "nowrap" }}>
                    {repairDetails.repeatedData.map((product, index) => (
                      <tr key={index}>
                        <td>{product.code}</td>
                        <td>{product.sub_category}</td>
                        <td>{product.metal_type}</td>
                        <td>{product.purity}</td>
                        <td>{product.gross_weight}</td>
                        <td>{product.stone_weight}</td>
                        <td>{product.wastage_weight}</td>
                        <td>{product.total_weight_av}</td>
                        <td>{product.making_charges}</td>
                        <td>{product.rate}</td>
                        <td>{product.tax_amt}</td>
                        <td>{product.total_price}</td>
                      </tr>
                    ))}
                    <tr style={{ fontWeight: "bold" }}>
                      <td colSpan="11" className="text-end">
                        Total Amount
                      </td>
                      <td>{repairDetails.uniqueData.total_amount}</td>
                    </tr>
                  </tbody>
                </Table>
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleCloseModal}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default EstimateTable;